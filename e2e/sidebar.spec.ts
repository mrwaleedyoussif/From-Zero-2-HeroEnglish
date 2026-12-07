import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// The portal menu (sidebar on a computer, bottom bar on a phone) and adding grades to a school.
test("owner: a short task bar, a menu of every page that closes by itself, and grades are easy to add", async ({
  page,
}) => {
  await signInByEmail(page, "owner@demo.linguapath.test");
  await page.goto("/en/owner");

  // The top bar fills the screen with the app, and gives the browser back.
  const full = page.locator("[data-full-screen]");
  await full.click();
  await expect(full).toHaveAttribute("aria-pressed", "true");
  await expect(full).toHaveAccessibleName("Leave full screen");
  await full.click();
  await expect(full).toHaveAttribute("aria-pressed", "false");

  // The task bar along the bottom is short: the main pages only, and a "More" button.
  const bar = page.locator("[data-taskbar]");
  expect(await bar.getByRole("link").count()).toBeLessThanOrEqual(7);
  await expect(bar.getByRole("link", { name: "Audit log", exact: true })).toHaveCount(0);
  // The side button opens the menu with every page; Escape tucks it away again.
  const button = page.locator("[data-menu-button]");
  const menu = page.locator("#side-menu");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect(menu).toHaveAttribute("data-open", "true");
  await expect(menu.getByRole("link", { name: "Audit log", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveAttribute("data-open", "false");
  await button.click();
  await page.getByRole("button", { name: "Fold the menu" }).click();
  await expect(menu).toHaveAttribute("data-open", "false");
  // A choice closes it by itself.
  await button.click();
  await menu.getByRole("link", { name: "Schools" }).click();
  await page.getByRole("link", { name: "Riyadh Demo School" }).click();
  await page.getByLabel("From grade").fill("1");
  await page.getByLabel("To grade").fill("3");
  await page.getByRole("button", { name: "Add these grades" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await expect(page.locator("[data-slot=badge]", { hasText: /^Grade 2$/ })).toBeVisible();

  // A full name typed as the code is refused with a message that says what a code is.
  await page.locator("#grade-code").evaluate((el) => el.removeAttribute("pattern"));
  await page.locator("#grade-code").evaluate((el) => el.removeAttribute("maxlength"));
  await page.locator("#grade-code").fill("Grade 9");
  await page.locator("#grade-name_en").fill("Grade 9");
  await page.locator("#grade-name_ar").fill("الصف التاسع");
  await page.getByRole("button", { name: "Add grade", exact: true }).click();
  await expect(page.getByText(/grade code must be 1 to 4 letters or digits/)).toBeVisible();

  // Phone: the bar fits the screen without scrolling; "More" reaches every other page, and
  // the open page then has its own place on the bar.
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/en/owner");
  expect(await bar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await bar.getByRole("link").filter({ visible: true }).count()).toBeLessThanOrEqual(4);
  await page.locator("[data-bar-more]").click();
  await menu.getByRole("link", { name: "Audit log", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/owner\/audit$/);
  await expect(bar.getByRole("link", { name: "Audit log", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(
    false,
  );
});
