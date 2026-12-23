import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// The public home page (needs the seeded local database for the demo school).
const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

for (const path of ["/en", "/ar"]) {
  test(`front page ${path}: one form for everyone, and a small link to join`, async ({ page }) => {
    // Colours are measured once things stand still: ask for reduced motion, as some users do.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.locator("form[data-sign-in]")).toHaveCount(1);
    await expect(page.locator("#who")).toBeVisible();
    await expect(page.locator("#pin")).toBeVisible();
    // The sign-in link is offered only to an email address.
    await expect(page.locator("button[name='link']")).toHaveCount(0);
    await page.locator("#who").fill("someone@as.edu.sa");
    await expect(page.locator("button[name='link']")).toBeVisible();
    await page.locator("#who").fill("omar.s");
    await expect(page.locator("button[name='link']")).toHaveCount(0);
    await audit(page);
    await page.locator("[data-entry-switch]").click();
    await expect(page.locator("[data-entry='signUp']")).toBeVisible();
    await expect(page.locator("[data-school-note]")).toBeVisible();
    await audit(page);
    await page.locator("[data-entry-switch]").click();
    await expect(page.locator("form[data-sign-in]")).toBeVisible();
  });
}

for (const c of [
  {
    path: "/en",
    start: /Start/,
    see: /See the departments/,
    title: "Departments",
    step: "STEP Preparation",
  },
  {
    path: "/ar",
    start: /ابدأ/,
    see: /شاهد الأقسام/,
    title: "الأقسام",
    step: "التحضير لاختبار STEP",
  },
]) {
  test(`departments ${c.path}: every one is shown, all marked Soon`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto(`${c.path}/departments/general`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(c.title);
    const cards = page.locator("[data-department]");
    await expect(cards).toHaveCount(11);
    // The unit departments (Phonics too), handwriting and STEP are open; the rest say Soon
    // (IELTS, MAP, GAT and SAT).
    await expect(page.locator("[data-department][data-soon]")).toHaveCount(4);
    await expect(page.locator('[data-department="step"]')).toContainText(c.step);
    await expect(page.locator('[data-department="step"]')).not.toHaveAttribute("data-soon", /.*/);
    await expect(page.locator("[data-department] a, [data-department] button")).toHaveCount(0);
    await audit(page);

    await page.goto(`${c.path}/departments/andalus-international`);
    await expect(page.locator("[data-department]")).toHaveCount(14);
    await expect(page.locator('[data-department="ghars"]')).toContainText("غرس");
    await audit(page);
  });
}
