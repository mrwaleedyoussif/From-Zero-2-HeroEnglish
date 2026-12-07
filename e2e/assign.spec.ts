import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. Two lessons of one unit are added for the test.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const content = (n: number) =>
  JSON.stringify({
    id: `RW-A1-U09-LS${n}`,
    strand: "RW",
    level: "A1",
    unit: 90 + n,
    title: `U9 · ${n}. Lesson ${n === 1 ? "one" : "two"}`,
    part_of: { level: 1, unit: 9, title: "My Family", lesson: n },
    passage: { id: "T9", title: "A text", paragraphs: ["Sami reads a book."] },
    comprehension: [
      { id: "Q9", type: "tfng", skill: "detail", stem: "Sami reads.", answer: "True" },
    ],
  });

test("a teacher assigns lessons to several students at once, starting from a lesson", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const since = sql("select now()");
  const omar = sql("select id from profiles where username = 'omar.s'");
  const sara = sql("select id from profiles where username = 'sara.k'");
  for (const n of [1, 2])
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('RW-A1-U09-LS${n}', 'RW', 'A1', ${90 + n}, 'U9 · ${n}. Lesson ${n === 1 ? "one" : "two"}',
           '${content(n)}'::jsonb, 'assign')`);
  try {
    await signInByEmail(page, "teacher@demo.linguapath.test");
    // The menu has the page, and every lesson in the list has an Assign button.
    await page.goto("/en/teacher");
    await expect(
      page.locator("[data-taskbar]").getByRole("link", { name: "Assign lessons" }),
    ).toBeVisible();
    await page.goto("/en/student/units/RW");
    await page
      .locator("[data-unit-group='L1-U9']")
      .evaluate((el) => ((el as HTMLDetailsElement).open = true));
    await page.locator("[data-assign-lesson='RW-A1-U09-LS1']").click();
    await expect(page).toHaveURL(/\/en\/teacher\/assign\?unit=RW-A1-U09-LS1$/);

    // That lesson is already chosen; a second one is found by typing part of its name.
    const lessons = page.locator("[data-pick-lessons]");
    await expect(lessons).toHaveAttribute("data-pick-lessons", "1");
    await expect(lessons.locator("[data-pick-unit='9']")).toHaveAttribute("aria-pressed", "true");
    await page.getByLabel("Type part of a lesson or unit name…").fill("lesson two");
    await lessons.locator("[data-pick-lesson='RW-A1-U09-LS2']").check();
    await expect(lessons).toHaveAttribute("data-pick-lessons", "2");

    // Sending with nobody ticked is refused with a reason.
    await page.locator("[data-assign-send]").click();
    await expect(page.getByText(/Choose who gets this work/)).toBeVisible();

    // Two students, found by name.
    const students = page.locator("[data-pick-students]");
    await page.getByLabel("Type part of a student's name…").fill("omar");
    await students.locator(`[data-pick-student='${omar}']`).check();
    await page.getByLabel("Type part of a student's name…").fill("sara");
    await students.locator(`[data-pick-student='${sara}']`).check();
    await expect(students).toHaveAttribute("data-pick-students", "2");
    await expect(students).toContainText("2 students chosen");
    await page.locator("[data-assign-send]").click();
    await expect(page.locator("[data-title]", { hasText: "Recommended" }).last()).toBeVisible();
    expect(
      sql(
        `select count(*) from unit_recommendations where unit_id like 'RW-A1-U09-LS%' and student_id in ('${omar}', '${sara}')`,
      ),
    ).toBe("4");
  } finally {
    sql(`delete from notifications where created_at >= '${since}'`);
    sql("delete from course_units where hash = 'assign'");
  }
});
