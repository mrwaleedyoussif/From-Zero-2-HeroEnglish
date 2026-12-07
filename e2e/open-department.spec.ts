import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school has no department list of its own, so its
// student is offered nothing until the Owner opens a department for him alone.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

test("the Owner opens a department for one student only", async ({ browser }) => {
  test.setTimeout(120_000);
  const omar = sql("select id from profiles where username = 'omar.s'");
  const signIn = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });
    return page;
  };
  try {
    // Before: no departments, and the handwriting page is closed to him.
    const before = await signIn();
    await expect(before.locator("[data-department]")).toHaveCount(0);
    await before.goto("/en/student/handwriting");
    await expect(before.getByRole("heading", { level: 1, name: "Handwriting" })).toHaveCount(0);

    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto(`/en/owner/users/${omar}/content`);
    const box = owner.locator("[data-open-departments]");
    await expect(box).toHaveAttribute("data-open-departments", "0");
    await box.getByLabel("Handwriting").check();
    await box.locator("[data-open-save]").click();
    await expect(owner.getByText("Saved", { exact: true })).toBeVisible();
    expect(sql(`select department from student_departments where student_id = '${omar}'`)).toBe(
      "handwriting",
    );
    expect(
      sql(
        `select count(*) from audit_log where action = 'student_departments.set' and target_id = '${omar}'`,
      ),
    ).toBe("1");

    // After: that one department is on his home page, open, and its page lets him in.
    const after = await signIn();
    const card = after.locator("[data-department='handwriting']");
    await expect(card).toBeVisible();
    await expect(card).not.toHaveAttribute("data-soon", "true");
    await expect(after.locator("[data-department]")).toHaveCount(1);
    await card.getByRole("link").click();
    await expect(after).toHaveURL(/\/en\/student\/handwriting$/);
    await expect(after.getByRole("heading", { level: 1, name: "Handwriting" })).toBeVisible();

    // From the Departments page the Owner finds students by name and closes it again.
    await owner.goto("/en/owner/departments?q=omar");
    const many = owner.locator("[data-open-for]");
    await expect(many.locator(`[data-opened-student='${omar}']`)).toContainText("Handwriting");
    await many.getByRole("checkbox", { name: /omar\.s/ }).check();
    await many.getByRole("checkbox", { name: "Handwriting" }).check();
    await many.locator("[data-close-go]").click();
    await expect(owner.getByText("Saved", { exact: true })).toBeVisible();
    await expect(many.locator(`[data-opened-student='${omar}']`)).toHaveCount(0);
    await many.getByRole("checkbox", { name: "Handwriting" }).check();
    await many.locator("[data-open-go]").click();
    await expect(many.locator(`[data-opened-student='${omar}']`)).toContainText("Handwriting");

    // Another student of the same school is not affected.
    expect(sql("select count(*) from student_departments")).toBe("1");
  } finally {
    sql(`delete from student_departments where student_id = '${omar}'`);
    sql(`delete from audit_log where action = 'student_departments.set'`);
  }
});
