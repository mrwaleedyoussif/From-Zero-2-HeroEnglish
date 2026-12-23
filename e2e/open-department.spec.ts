import { execFileSync } from "node:child_process";
import { expect, type Browser, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. Every learner has the same list; here the Owner
// changes it for one person: a department without lessons announced, an open one closed.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

async function student(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/en/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
  return page;
}

test("the Owner opens, closes or hides departments for any person", async ({ browser }) => {
  test.setTimeout(150_000);
  const omar = sql("select id from profiles where username = 'omar.s'");
  const teacherId = sql(
    "select p.id from profiles p join auth.users u on u.id = p.id where u.email = 'teacher@demo.linguapath.test'",
  );
  try {
    // Before: the list everyone has, without the departments that have no lessons yet.
    const before = await student(browser);
    await expect(before.locator("[data-department]")).toHaveCount(11);
    await expect(before.locator("[data-department='ghars']")).toHaveCount(0);

    // On his own page: Handwriting open for him, Ghars announced; it can't be opened yet.
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto(`/en/owner/users/${omar}`);
    const box = owner.locator("[data-user-departments]");
    await box.getByLabel("Handwriting").selectOption("open");
    const ghars = box.locator("[data-user-department='ghars'] select");
    await expect(ghars.locator("option[value='open']")).toHaveCount(0);
    await ghars.selectOption("soon");
    await box.locator("[data-user-departments-save]").click();
    await expect(owner.getByText("Saved", { exact: true })).toBeVisible();
    expect(
      sql(
        `select string_agg(department || ':' || state, ',' order by department)
         from student_departments where student_id = '${omar}'`,
      ),
    ).toBe("ghars:soon,handwriting:open");
    expect(
      sql(
        `select count(*) from audit_log where action = 'user_departments.set' and target_id = '${omar}'`,
      ),
    ).toBe("1");
    const after = await student(browser);
    await expect(after.locator("[data-department='ghars'][data-soon]")).toBeVisible();
    const card = after.locator("[data-department='handwriting']");
    await expect(card).not.toHaveAttribute("data-soon", "true");
    await card.getByRole("link").click();
    await expect(after.getByRole("heading", { level: 1, name: "Handwriting" })).toBeVisible();

    // Owner → Departments: find a teacher by name and hide STEP for him; close Handwriting
    // for the student. Staff accounts work the same way.
    await owner.goto("/en/owner/departments?q=demo teacher");
    const many = owner.locator("[data-open-for]");
    await many.locator(`input[name='user'][value='${teacherId}']`).check();
    await many.getByRole("checkbox", { name: "STEP Preparation", exact: true }).check();
    await many.locator("[data-set-mode='hidden']").click();
    await expect(owner.getByText("Saved", { exact: true })).toBeVisible();
    await expect(many.locator(`[data-opened-student='${teacherId}']`)).toContainText(
      "STEP Preparation: Hidden",
    );
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto("/en/teacher/departments");
    await expect(teacher.locator("[data-department='handwriting']")).toBeVisible();
    await expect(teacher.locator("[data-department='step']")).toHaveCount(0);
    await teacher.goto("/en/student/step");
    await expect(teacher.getByRole("heading", { level: 1, name: /STEP/ })).toHaveCount(0);

    await owner.goto("/en/owner/departments?q=omar");
    await many.getByRole("checkbox", { name: /omar\.s/ }).check();
    await many.getByRole("checkbox", { name: "Handwriting" }).check();
    await many.locator("[data-set-mode='soon']").click();
    await expect(owner.getByText("Saved", { exact: true })).toBeVisible();
    await expect(many.locator(`[data-opened-student='${omar}']`)).toContainText(
      "Handwriting: Closed",
    );
    const closed = await student(browser);
    await expect(closed.locator("[data-department='handwriting']")).toHaveAttribute(
      "data-soon",
      "true",
    );

    // Back to their list: nothing of their own is left but Ghars.
    await many.getByRole("checkbox", { name: /omar\.s/ }).check();
    await many.getByRole("checkbox", { name: "Handwriting" }).check();
    await many.locator("[data-set-mode='normal']").click();
    await expect(many.locator(`[data-opened-student='${omar}']`)).not.toContainText("Handwriting");
  } finally {
    sql("delete from student_departments");
    sql("delete from audit_log where action = 'user_departments.set'");
  }
});
