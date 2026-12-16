import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment, so the demo student has a department list; everything is put back afterwards.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

const unit = (n: number) =>
  JSON.stringify({
    id: `RW-A1-U0${n}`,
    strand: "RW",
    level: "A1",
    unit: n,
    title: `Shown unit ${n}`,
    passage: { id: `T${n}`, title: "A text", paragraphs: ["Reem has a new phone."] },
    comprehension: [
      { id: `Q${n}`, type: "tfng", skill: "detail", stem: "Reem has a phone.", answer: "True" },
    ],
  });

async function signInStudent(page: Page) {
  await page.goto("/en/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });
}

test("a teacher chooses what one student is shown; the student sees only that", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const omar = sql("select id from profiles where username = 'omar.s'");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  for (const n of [1, 2])
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('RW-A1-U0${n}', 'RW', 'A1', ${n}, 'Shown unit ${n}', '${unit(n)}'::jsonb, 's${n}')
         on conflict (id) do nothing`);
  try {
    // 1. Normally the student has several departments and both units of the course.
    const page = await (await browser.newContext()).newPage();
    await signInStudent(page);
    const cards = page.locator("[data-widget='widget.student.departments'] [data-department]");
    await expect(cards.nth(1)).toBeVisible(); // more than one
    await page.goto("/en/student/units/RW");
    await expect(page.locator("[data-unit='RW-A1-U01']")).toBeVisible();
    await expect(page.locator("[data-unit='RW-A1-U02']")).toBeVisible();

    await page.goto("/en/student/step/mocks");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("STEP mock exams");

    // 2. The teacher opens the student's page and ticks only unit 2 of Reading and Writing.
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto(`/en/teacher/groups/${omar}`);
    await teacher.locator("[data-content-open]").click();
    await expect(teacher.locator("[data-content-mode='all']")).toBeVisible();
    await teacher.getByRole("radio", { name: "Only what I tick below" }).check();
    const rw = teacher.locator("[data-content-department='readingWriting']");
    await rw.getByText("Choose levels or units instead").click();
    await rw.getByText("Units of A1", { exact: true }).click();
    await rw.getByRole("checkbox", { name: /Shown unit 2/ }).check();
    await teacher.locator("[data-content-save]").click();
    await expect(teacher.getByText("Saved", { exact: true })).toBeVisible();

    // 3. The student now has that one department, with that one unit, open at once.
    await page.goto("/en/student");
    await expect(cards).toHaveCount(1);
    await expect(cards).toHaveAttribute("data-department", "readingWriting");
    await page.goto("/en/student/units/RW");
    await expect(page.locator("[data-unit]")).toHaveCount(1);
    await expect(page.locator("[data-unit='RW-A1-U02']:not([data-locked])")).toBeVisible();
    await page.goto("/en/student/units/RW/RW-A1-U02");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Shown unit 2");
    // What was not chosen cannot be opened by typing its address either.
    await page.goto("/en/student/units/RW/RW-A1-U01");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Shown unit 1")).toHaveCount(0);
    await expect(page.locator("[data-part]")).toHaveCount(0);

    // STEP was not ticked, so its mock exams are closed to this student too.
    await page.goto("/en/student/step/mocks");
    await expect(page.getByRole("heading", { level: 1 })).not.toContainText("STEP mock exams");

    // 4. Back to "everything": the limit is gone.
    await teacher.reload();
    await expect(teacher.locator("[data-content-mode='only']")).toBeVisible();
    await teacher.getByRole("radio", { name: /Everything the school offers/ }).check();
    await teacher.locator("[data-content-save]").click();
    await expect(teacher.getByText("Saved", { exact: true })).toBeVisible();
    await page.goto("/en/student/units/RW");
    await expect(page.locator("[data-unit='RW-A1-U01']")).toBeVisible();
    await expect(page.locator("[data-unit='RW-A1-U02']")).toBeVisible();
  } finally {
    sql(`delete from student_content where student_id = '${omar}'`);
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
    sql("delete from course_units where id in ('RW-A1-U01', 'RW-A1-U02')");
  }
});
