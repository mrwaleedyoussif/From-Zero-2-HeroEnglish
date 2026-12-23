import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs a running, seeded local Supabase (Mailpit for magic links).
test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase not configured");
// Supabase keeps only the newest magic link per user, so these sign-ins must not overlap.
test.describe.configure({ mode: "serial" });

const WIDGET = "widget.teacher.atRiskStudents";
const widget = `[data-widget="${WIDGET}"]`;

test("acceptance: hiding a widget for class 4A removes it only for 4A's teacher", async ({
  browser,
}) => {
  test.setTimeout(90_000); // three people sign in by email
  const owner = await (await browser.newContext()).newPage();
  await signInByEmail(owner, "owner@demo.linguapath.test");
  await expect(owner).toHaveURL(/\/en\/home$/);

  // Owner adds the rule in the Visibility Studio.
  await owner.goto(`/en/owner/visibility?key=${WIDGET}`);
  await owner.getByLabel("Action").selectOption("hide");
  await owner.getByLabel("For", { exact: true }).selectOption({ label: "Class: RIY01 · 4A" });
  await owner.getByRole("button", { name: "Add rule" }).click();
  await expect(owner.getByText("Saved")).toBeVisible();
  await expect(owner.locator('[data-class="4A"]')).toContainText("hidden");
  await expect(owner.locator('[data-class="4B"]')).toContainText("shown");

  try {
    const t4a = await (await browser.newContext()).newPage();
    await signInByEmail(t4a, "teacher@demo.linguapath.test");
    await expect(t4a).toHaveURL(/\/en\/home$/);
    await expect(t4a.locator('[data-widget="widget.teacher.classRoster"]')).toBeVisible();
    await expect(t4a.locator(widget)).toHaveCount(0);

    const t4b = await (await browser.newContext()).newPage();
    await signInByEmail(t4b, "teacher.4b@demo.linguapath.test");
    await expect(t4b).toHaveURL(/\/en\/home$/);
    await expect(t4b.locator(widget)).toBeVisible();

    // "Check a person" explains the decision.
    await owner.goto(`/en/owner/visibility?key=${WIDGET}&user=teacher@demo.linguapath.test`);
    await expect(owner.getByRole("status").filter({ hasText: "does not see it" })).toBeVisible();
  } finally {
    // Leave the database as we found it (soft: never hide the real failure).
    await owner.goto(`/en/owner/visibility?key=${WIDGET}`);
    await owner.getByRole("button", { name: "Remove" }).first().click();
    await expect.soft(owner.getByText("Removed")).toBeVisible();
    await expect.soft(owner.getByText("No rules — everyone gets the default.")).toBeVisible();
  }
});

test("one home page: each person sees the cards and the menu of what they may use", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await signInByEmail(page, "owner@demo.linguapath.test");
  await expect(page).toHaveURL(/\/en\/home$/);
  await expect(page.locator('[data-widget="widget.owner.schools"]')).toBeVisible();
  await expect(page.locator("[data-home-card='/owner/users']")).toBeVisible();
  // The Owner's other areas wait folded, here and in the menu; messages appear once.
  await expect(page.locator("[data-home-card$='/messages']")).toHaveCount(1);
  await expect(page.locator("[data-home-card='/teacher/units']")).toBeHidden();
  await page.locator("[data-home-section='teacher'] summary").click();
  await expect(page.locator("[data-home-card='/teacher/units']")).toBeVisible();
  await page.locator("[data-menu-button]").click();
  const menu = page.locator("#side-menu");
  await menu.locator("[data-side-section] summary", { hasText: "School leadership" }).click();
  await menu.locator("a[href='/en/leadership']").click();
  await expect(page).toHaveURL(/\/en\/leadership$/);

  // A teacher sees teaching pages and nothing of the Owner's.
  const teacher = await (await browser.newContext()).newPage();
  await signInByEmail(teacher, "teacher@demo.linguapath.test");
  await expect(teacher.locator("[data-home-card='/teacher/units']")).toBeVisible();
  await expect(teacher.locator("a[href*='/owner']")).toHaveCount(0);
  await teacher.goto("/en/teacher");
  await expect(teacher).toHaveURL(/\/en\/home$/);
});
