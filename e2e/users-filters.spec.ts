import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// The Owner narrows the users list by school, grade, class, type, role and status (demo seed:
// RIY01 grade 4 has 4A with 10 students and Demo Teacher, 4B with 10 and Demo Teacher 4B).
test("the Owner filters users by school, grade, class, role, type and status", async ({ page }) => {
  test.setTimeout(90_000);
  await signInByEmail(page, "owner@demo.linguapath.test");
  await page.goto("/en/owner/users");
  const rows = page.locator("tbody tr");
  const found = page.locator("[data-users-found]");
  const bar = page.locator("[data-user-filters]");

  // A school brings its grades and classes; a choice applies at once.
  await bar
    .getByLabel("School", { exact: true })
    .selectOption({ label: "RIY01 · Riyadh Demo School" });
  await expect(page).toHaveURL(/school=/);
  await bar.getByLabel("Grade", { exact: true }).selectOption({ label: "Grade 4" });
  await expect(found).toHaveAttribute("data-users-found", "22");

  await bar.getByLabel("Class", { exact: true }).selectOption({ label: "4A" });
  await expect(found).toHaveAttribute("data-users-found", "11");
  await expect(rows.filter({ hasText: "Demo Teacher 4B" })).toHaveCount(0);
  await expect(rows.filter({ hasText: "Omar Saleh" })).toContainText("4A");

  await bar.getByLabel("Type", { exact: true }).selectOption({ label: "Staff" });
  await expect(found).toHaveAttribute("data-users-found", "1");
  await expect(rows.first()).toContainText("Demo Teacher");

  // A role across the whole school; every role stays on each person's badges.
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/en\/owner\/users$/);
  await bar.getByLabel("Role", { exact: true }).selectOption({ label: "Teacher" });
  await expect(rows.filter({ hasText: "Demo Teacher 4B" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Omar Saleh" })).toHaveCount(0);

  await bar.getByLabel("Role", { exact: true }).selectOption({ label: "Student" });
  await expect(rows.filter({ hasText: "Demo Teacher" })).toHaveCount(0);
  await bar.getByLabel("Status", { exact: true }).selectOption({ label: "Active" });
  await page.waitForURL(/status=active/);
  await expect(found).toHaveAttribute("data-users-found", "20");
  await bar.getByLabel("Search", { exact: true }).fill("Omar");
  await bar.getByRole("button", { name: "Filter" }).click();
  await page.waitForURL(/q=Omar/);
  await expect(found).toHaveAttribute("data-users-found", "1");
  await expect(rows.first()).toContainText("Omar Saleh");
});
