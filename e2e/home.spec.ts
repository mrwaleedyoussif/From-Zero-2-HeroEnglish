import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// The public home page (needs the seeded local database for the demo school).
const audit = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
};

for (const c of [
  {
    path: "/en",
    signIn: "Sign in",
    signUp: "Sign up",
    student: /School student/,
    staff: /Teachers and staff/,
    learner: /Learner \(not through a school\)/,
  },
  {
    path: "/ar",
    signIn: "تسجيل الدخول",
    signUp: "إنشاء حساب",
    student: /طالب مدرسة/,
    staff: /المعلمون والموظفون/,
    learner: /متعلّم \(ليس عن طريق مدرسة\)/,
  },
]) {
  test(`home ${c.path}: only signing in or signing up`, async ({ page }) => {
    // Colours are measured once things stand still: ask for reduced motion, as some users do.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(c.path);
    await expect(page.getByRole("tab", { name: c.signIn })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // School student first: the school code, username and PIN form.
    await expect(page.getByRole("radio", { name: c.student })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.locator("[data-door-form='student'] input[name='pin']")).toBeVisible();
    await audit(page);
    await page.getByRole("radio", { name: c.staff }).click();
    await expect(
      page.locator("[data-door-form='staff'] input[name='email']").first(),
    ).toBeVisible();
    await page.getByRole("radio", { name: c.learner }).click();
    await expect(page.locator("[data-door-form='learner']")).toBeVisible();
    // The last way in is remembered.
    await page.reload();
    await expect(page.getByRole("radio", { name: c.learner })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.getByRole("tab", { name: c.signUp }).click();
    await expect(page.locator("[data-entry='signUp']")).toBeVisible();
    await expect(page.locator("[data-school-note]")).toBeVisible();
    await audit(page);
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
