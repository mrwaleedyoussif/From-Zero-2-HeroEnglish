import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment so its student is offered the course units.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const content = JSON.stringify({
  id: "RW-A1-U07",
  strand: "RW",
  level: "A1",
  unit: 7,
  title: "Calendar unit",
  passage: { id: "T7", title: "A text", paragraphs: ["Reem has a new phone."] },
  comprehension: [
    { id: "Q7", type: "tfng", skill: "detail", stem: "Reem has a phone.", answer: "True" },
  ],
});

test("a unit recommended with a date shows on the student's and the teacher's calendar", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const since = sql("select now()");
  // The 20th of next month: a day that is never in the past and never today.
  const due = sql(
    "select to_char(date_trunc('month', now()) + interval '1 month 19 days', 'YYYY-MM-DD')",
  );
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  sql(`insert into course_units (id, strand, level, unit, title, content, hash)
       values ('RW-A1-U07', 'RW', 'A1', 7, 'Calendar unit', '${content}'::jsonb, 'cal')`);
  try {
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto("/en/teacher/calendar");
    await expect(teacher.locator("[data-calendar-empty]")).toBeVisible();
    await teacher.goto("/en/student/units/RW/RW-A1-U07?recommend=1");
    const panel = teacher.locator("[data-part='recommend']");
    await panel
      .getByRole("navigation", { name: "Choose a class" })
      .getByRole("link")
      .first()
      .click();
    await panel.getByRole("checkbox", { name: /The whole class/ }).check();
    await panel.getByLabel("Do it by (optional)").fill(due);
    await panel.locator("[data-recommend]").click();
    await expect(teacher.getByText("Recommended", { exact: true })).toBeVisible();

    // The teacher's calendar: one line for the class, with its students counted.
    await teacher.goto(`/en/teacher/calendar?month=${due.slice(0, 7)}`);
    const cell = teacher.locator(`[data-day='${due}']`);
    await expect(cell.locator("[data-event='unit']")).toHaveCount(1);
    await expect(cell).toContainText("Calendar unit");
    await expect(cell).toContainText("10 students");

    // The student's calendar: the unit on its day, opening the unit.
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });
    await page.goto("/en/student/calendar");
    await page.getByRole("link", { name: "Next month" }).click();
    await expect(page).toHaveURL(new RegExp(`month=${due.slice(0, 7)}`));
    const mine = page.locator(`[data-day='${due}'] [data-event='unit']`);
    await expect(mine).toContainText("Calendar unit");
    await mine.click();
    await expect(page).toHaveURL(/\/student\/units\/RW\/RW-A1-U07$/);

    // On a phone the same day is a list entry.
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/ar/student/calendar?month=${due.slice(0, 7)}`);
    await expect(page.locator(`[data-list-day='${due}']`)).toContainText("Calendar unit");
  } finally {
    sql(`delete from notifications where created_at >= '${since}'`);
    sql("delete from course_units where id = 'RW-A1-U07'");
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
  }
});
