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
  // Two lessons of one unit, as the Pathway books come.
  for (const n of [1, 2])
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('RW-A1-U09-LS${n}', 'RW', 'A1', ${90 + n}, 'U9 · ${n}. Lesson ${n === 1 ? "one" : "two"}',
           '${content}'::jsonb || '{"part_of":{"level":1,"unit":9,"title":"My Family","lesson":${n}}}'::jsonb, 'give')`);
  try {
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto(`/en/teacher/groups/${omar}?give=unit&course=RW`);
    const box = teacher.locator("[data-part='give-work']");
    await expect(box.locator("[data-given]")).toHaveAttribute("data-given", "0");

    // Assign without a date: refused with a reason.
    // Department, then level: the units of that level are there to tick.
    await box.locator("[data-give-level='A1']").click();
    await expect(teacher).toHaveURL(/give=unit&course=RW&level=A1/);
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText(/Tick at least one lesson/)).toBeVisible();
    await box.locator("[data-give-pick='RW-A1-U08']").check();
    await box.getByRole("radio", { name: "Assign (required)" }).check();
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText(/Assigned work needs a date/)).toBeVisible();

    // With a date it is sent, and listed as Required.
    await box.locator("[data-give-pick='RW-A1-U08']").check();
    await box.getByRole("radio", { name: "Assign (required)" }).check();
    await box.getByLabel("Done by (date)").fill(due);
    await box.locator("[data-give-send]").click();
    await expect(teacher.getByText("Assigned", { exact: true })).toBeVisible();
    await teacher.reload();
    await expect(box.locator("[data-given-row='unit']")).toContainText("Given unit");
    await expect(box.locator("[data-given-row='unit']")).toContainText("Required");

    // A unit with lessons: choose the unit, tick two lessons, send once.
    await teacher.goto(`/en/teacher/groups/${omar}?give=unit&course=RW&level=A1`);
    await box.locator("[data-give-unit='L1-U9']").click();
    await expect(box.locator("[data-give-unit='L1-U9']")).toContainText("Unit 9 · My Family");
    await expect(box.locator("label", { hasText: "Lesson 1 · Lesson one" })).toBeVisible();
    await box.locator("[data-give-pick='RW-A1-U09-LS1']").check();
    await box.locator("[data-give-pick='RW-A1-U09-LS2']").check();
    await box.locator("[data-give-send]").click();
    await expect(teacher.locator("[data-title]", { hasText: "Recommended" }).last()).toBeVisible();
    expect(
      sql(
        `select count(*) from unit_recommendations where student_id = '${omar}' and unit_id like 'RW-A1-U09-LS%'`,
      ),
    ).toBe("2");

    // A skill: the whole department, as a recommendation.
    await box.locator("[data-give='skill']").click();
    await expect(teacher).toHaveURL(/give=skill&course=RW/);
    // The library choice is offered only when active library lessons exist (other tests may add some).
    const library = Number(sql("select count(*) from lessons where status = 'active'"));
    await expect(box.locator("[data-give='lesson']")).toHaveCount(library > 0 ? 1 : 0);
    await box.locator("[data-give-send]").click();
    await expect(teacher.locator("[data-title]", { hasText: "Recommended" }).last()).toBeVisible();
    await teacher.reload();
    await expect(box.locator("[data-given-row='skill']")).toContainText("Recommended");

    // The student sees the unit marked Required, with its day.
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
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
    sql("delete from course_units where id like 'RW-A1-U0%' and hash = 'give'");
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
  }
});
