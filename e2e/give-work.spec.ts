import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment so its student is offered the course units.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const content = JSON.stringify({
  id: "RW-A1-U08",
  strand: "RW",
  level: "A1",
  unit: 8,
  title: "Given unit",
  passage: { id: "T8", title: "A text", paragraphs: ["Sami reads a book."] },
  comprehension: [{ id: "Q8", type: "tfng", skill: "detail", stem: "Sami reads.", answer: "True" }],
});

test("from a student's page a teacher assigns a unit and recommends a skill", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const since = sql("select now()");
  const omar = sql("select id from profiles where username = 'omar.s'");
  const due = sql("select to_char(now() + interval '1 day', 'YYYY-MM-DD')");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  sql(`insert into course_units (id, strand, level, unit, title, content, hash)
       values ('RW-A1-U08', 'RW', 'A1', 8, 'Given unit', '${content}'::jsonb, 'give')`);
  try {
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto(`/en/teacher/groups/${omar}?give=unit&course=RW`);
    const box = teacher.locator("[data-part='give-work']");
    await expect(box.locator("[data-given]")).toHaveAttribute("data-given", "0");

    // Assign without a date: refused with a reason.
    await box.getByLabel("A unit").selectOption("RW-A1-U08");
    await box.getByRole("radio", { name: "Assign (required)" }).check();
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText(/Assigned work needs a date/)).toBeVisible();

    // With a date it is sent, and listed as Required.
    await box.getByLabel("Done by (date)").fill(due);
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText("Assigned", { exact: true })).toBeVisible();
    await teacher.reload();
    await expect(box.locator("[data-given-row='unit']")).toContainText("Given unit");
    await expect(box.locator("[data-given-row='unit']")).toContainText("Required");

    // A skill: the whole department, as a recommendation.
    await box.locator("[data-give='skill']").click();
    await expect(teacher).toHaveURL(/give=skill&course=RW/);
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText("Recommended", { exact: true })).toBeVisible();
    await teacher.reload();
    await expect(box.locator("[data-given-row='skill']")).toContainText("Recommended");

    // The student sees the unit marked Required, with its day.
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });
    const pick = page.locator("[data-recommended='RW-A1-U08']");
    await expect(pick.locator("[data-work-tag='required']")).toContainText("Required");
  } finally {
    sql(`delete from notifications where created_at >= '${since}'`);
    sql("delete from course_recommendations where strand = 'RW'");
    sql("delete from course_units where id = 'RW-A1-U08'");
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
  }
});
