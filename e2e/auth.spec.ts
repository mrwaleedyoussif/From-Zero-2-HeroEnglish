import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { mailLink, signInByEmail } from "./helpers";

// Needs a running, seeded Supabase (npm run db:start && npm run db:reset) and its env vars.
test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase not configured");

const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

test("student signs in with school code, username and PIN", async ({ page }) => {
  await page.goto("/en/student-login");
  // Older cards: the school code field opens behind a link (newer cards have none).
  await page.getByRole("button", { name: "My card has a school code and a PIN" }).click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("111111");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("not right")).toBeVisible();
  // A failed attempt keeps what was typed, except the PIN.
  await expect(page.getByLabel("Username")).toHaveValue("omar.s");
  await expect(page.getByLabel("PIN (6 digits)")).toHaveValue("");

  await page.getByLabel("PIN (6 digits)").fill("246810");
  // The eye button shows the PIN so the learner can check it, and hides it again.
  const pin = page.getByLabel("PIN (6 digits)");
  await expect(pin).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show what I typed" }).click();
  await expect(pin).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide what I typed" }).click();
  await expect(pin).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Sign in" }).click();
  // Lands on the student gate (highest-priority gate the student may enter).
  await expect(page).toHaveURL(/\/en\/home$/);
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Omar Saleh" })).toBeVisible();

  // Students cannot enter the owner gate: they are sent back to their own gate.
  await page.goto("/en/owner/users");
  await expect(page).toHaveURL(/\/en\/home$/);
});

test("an Arabic reader gets the portal in Arabic after signing in", async ({ page }) => {
  await page.goto("/ar/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.locator("#schoolCode").fill("riy01");
  await page.locator("#who").fill("omar.s");
  await page.locator('input[name="pin"]').fill("246810");
  await page.locator('[data-sign-in] button[type="submit"]').click();
  await expect(page).toHaveURL(/\/ar\/home$/);
  // Pages after sign-in once fell back to English: the page's language was not passed on.
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/مرحب/);
  await expect(page.locator("[data-home-card='/student/lessons']")).toBeVisible();
  // No sideways scrolling on a phone.
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("signed-out visitors are sent to sign in", async ({ page }) => {
  await page.goto("/en/owner/roles");
  await expect(page).toHaveURL(/\/en$/);
});

test("Andalus staff are invited by their school email and sign in from the invitation", async ({
  browser,
}) => {
  // The demo school becomes an Andalus International one for this test.
  const name = sql("select name_en from schools where code = 'RIY01'");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  try {
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto(
      `/en/owner/users?school=${sql("select id from schools where code = 'RIY01'")}`,
    );
    const email = `invited.${Date.now()}@as.edu.sa`;
    const since = Date.now() - 1000;
    await owner.locator("#invite-full_name").fill("Invited Principal");
    await owner.locator("#invite-email").fill(email);
    await owner.locator("#invite-role_id").selectOption({ label: "Principal" });
    await owner.getByRole("button", { name: "Send invite" }).click();
    await expect(owner.getByText("Invitation sent")).toBeVisible();

    // The invitation link carries its tokens in the URL fragment (no PKCE code).
    const invited = await (await browser.newContext()).newPage();
    await invited.goto(await mailLink(email, since));
    await expect(invited).toHaveURL(/\/en\/home$/);
    await expect(
      invited.getByRole("heading", { level: 1, name: "Welcome, Invited Principal" }),
    ).toBeVisible();
  } finally {
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
  }
});

test("other staff get a username and a strong password instead of an email", async ({
  browser,
}) => {
  const owner = await (await browser.newContext()).newPage();
  await signInByEmail(owner, "owner@demo.linguapath.test");
  await owner.goto("/en/owner/users");
  await expect(owner.locator("#invite-email")).toHaveCount(0);
  await owner.locator("#invite-full_name").fill("Platform Helper");
  await owner.locator("#invite-role_id").selectOption({ label: "Principal" });
  await owner.getByRole("button", { name: "Create username & password" }).click();
  const shown = owner.getByRole("status").filter({ hasText: "Write this down" });
  await expect(shown).toBeVisible({ timeout: 15_000 });
  const [, username, password] =
    /(platform\.h(?:\d{3})?) · (\S{8})/.exec(await shown.innerText()) ?? [];
  const helper = await (await browser.newContext()).newPage();
  await helper.goto("/en/student-login");
  await helper.getByLabel("Username").fill(username ?? "");
  await helper.getByLabel("Password").fill(password ?? "");
  await helper.getByRole("button", { name: "Sign in" }).click();
  await expect(helper).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
  sql(
    "delete from auth.users where id in (select id from profiles where full_name = 'Platform Helper')",
  );
});

test("staff can set a password and then sign in with it, without an email", async ({ page }) => {
  const password = `a-long-school-password-${Date.now()}`; // never the one saved by an earlier run
  await signInByEmail(page, "principal@demo.linguapath.test");
  await page.goto("/en/account");
  await page.getByLabel("New password").fill("short");
  await page.getByLabel("Type it again").fill("short");
  await page.locator("#new-password").evaluate((el) => el.removeAttribute("minlength"));
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.locator("main form").getByRole("alert")).toContainText(
    "at least 10 characters",
  );
  await page.getByLabel("New password").fill(password);
  await page.getByLabel("Type it again").fill(password);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.locator("main form").getByRole("status")).toContainText("Password saved");

  await page.context().clearCookies();
  await page.goto("/en");
  const form = page.locator("[data-sign-in]");
  await form.getByLabel("Username or email").fill("principal@demo.linguapath.test");
  await form.getByLabel("Password").fill("not-the-password");
  await form.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("don't match");
  await expect(form.getByLabel("Username or email")).toHaveValue("principal@demo.linguapath.test");
  await form.getByLabel("Password").fill(password);
  await form.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/home$/);
});

test("old sign-in addresses lead to the one sign-in page", async ({ page }) => {
  await page.goto("/en/login?error=no_account");
  await expect(page).toHaveURL(/\/en\?error=no_account$/);
  await expect(page.getByRole("alert").first()).toContainText("no Zero-2-Hero English account");
  await page.goto("/ar/student-login?school=riy01");
  await expect(page).toHaveURL(/\/ar\?school=riy01$/);
  await expect(page.locator("#schoolCode")).toHaveValue("RIY01");
  await page.goto("/en/learner");
  await expect(page).toHaveURL(/\/en\?join=1$/);
  await expect(page.locator("[data-entry='signUp']")).toBeVisible();
});

test("someone not signed in can open the sign-in page only", async ({ page }) => {
  for (const path of [
    "/departments/general",
    "/placement",
    "/placement/test",
    "/home",
    "/student",
    "/teacher/units",
    "/account",
  ]) {
    await page.goto(`/en${path}`);
    await expect(page, path).toHaveURL(/\/en$/);
    await expect(page.locator("[data-sign-in]")).toBeVisible();
  }
});
