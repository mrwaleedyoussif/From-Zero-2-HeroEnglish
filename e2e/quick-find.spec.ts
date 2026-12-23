import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const content = JSON.stringify({
  id: "RW-A1-U09",
  strand: "RW",
  level: "A1",
  unit: 9,
  title: "Findable unit",
  passage: { id: "T9", title: "A text", paragraphs: ["Sami reads a book."] },
  comprehension: [{ id: "Q9", type: "tfng", skill: "detail", stem: "Sami reads.", answer: "True" }],
});

// A click that lands before the page's scripts are ready is lost: press until the box is there.
const openFind = (page: Page) =>
  expect(async () => {
    await page.locator("[data-quick-find]").click({ timeout: 2000 });
    await expect(page.locator("[data-find-input]")).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });

test("quick find jumps to a page, a student or a unit, within each person's rights", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const omar = sql("select id from profiles where username = 'omar.s'");
  sql(`insert into course_units (id, strand, level, unit, title, content, hash)
       values ('RW-A1-U09', 'RW', 'A1', 9, 'Findable unit', '${content}'::jsonb, 'find')`);
  try {
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto("/en/teacher");
    const results = teacher.locator("[data-find-results]");

    // A page of the menu: typed, then opened with Enter.
    await openFind(teacher);
    await teacher.locator("[data-find-input]").fill("moni");
    await expect(results.locator("[data-find-hit='/teacher/monitor']")).toBeVisible();
    await teacher.locator("[data-find-input]").press("Enter");
    await expect(teacher).toHaveURL(/\/en\/teacher\/monitor$/);

    // A student of the teacher's classes, and a unit by its title (Ctrl+K opens it too).
    // (Pressed in the instant the new page's header takes over it is lost: press again.)
    await expect(async () => {
      await teacher.keyboard.press("Control+k");
      await expect(teacher.locator("[data-find-input]")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await teacher.locator("[data-find-input]").fill("omar");
    await expect(results.locator(`[data-find-hit='/teacher/groups/${omar}']`)).toContainText(
      "Omar",
    );
    await teacher.locator("[data-find-input]").fill("findable");
    await results.locator("[data-find-hit='/student/units/RW/RW-A1-U09']").click();
    await expect(teacher.getByRole("heading", { level: 1 })).toContainText("Findable unit");
    await teacher.keyboard.press("Control+k");
    await teacher.locator("[data-find-input]").fill("zzzz");
    await expect(teacher.locator("[data-find-empty]")).toContainText("Nothing found");

    // A student finds their pages, but no people, and no unit of a course closed to them.
    sql(`insert into department_states (audience, department, state)
      values ('general', 'readingWriting', 'soon')
      on conflict (audience, department) do update set state = excluded.state`);
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
    await openFind(page);
    await page.locator("[data-find-input]").fill("rew");
    await expect(page.locator("[data-find-hit='/student/rewards']")).toBeVisible();
    await page.locator("[data-find-input]").fill("lina");
    await expect(page.locator("[data-find-empty]")).toBeVisible();
    await page.locator("[data-find-input]").fill("findable");
    await expect(page.locator("[data-find-empty]")).toBeVisible();

    // Once the course is open, the unit is found.
    sql(`insert into department_states (audience, department, state)
      values ('general', 'readingWriting', 'open')
      on conflict (audience, department) do update set state = excluded.state`);
    await page.locator("[data-find-input]").fill("findable u");
    await expect(page.locator("[data-find-hit='/student/units/RW/RW-A1-U09']")).toBeVisible();
  } finally {
    sql("delete from department_states where department = 'readingWriting'");
    sql("delete from course_units where id = 'RW-A1-U09'");
  }
});
