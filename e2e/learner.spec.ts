import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// General learners: needs the local Supabase and GENERAL_LEARNERS_ENABLED=true.
test.skip(
  !process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.GENERAL_LEARNERS_ENABLED !== "true",
  "general learners not enabled",
);

/**
 * The app emails the code through its mail adapter, which only logs in tests. Ask Supabase Auth
 * for a fresh code for the same address instead (it replaces the emailed one): everything but
 * the email's delivery is still exercised.
 */
async function freshCode(email: string): Promise<string> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ type: "magiclink", email }),
  });
  const { email_otp } = (await res.json()) as { email_otp?: string };
  if (!email_otp) throw new Error(`No code for ${email}`);
  return email_otp;
}

const signInAsOwner = async (page: Page) => {
  await signInByEmail(page, "owner@demo.linguapath.test");
  await page.goto("/en/owner/learners");
};
/** Email → code → the welcome form, ready to be filled in. */
async function reachWelcome(page: Page, email: string) {
  await page.goto("/en/learner");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText(`We sent a code to ${email}`)).toBeVisible();
  await page.getByLabel("Code from the email").fill(await freshCode(email));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/en\/learner\/welcome$/);
  await page.getByLabel("Your name").fill("Layla Learner");
  await page.getByLabel("I am 18 or older.").check();
  await page.getByLabel(/I agree that/).check();
}
/** After "Start learning": the username and password are shown once; note them, go on. */
async function takeLogin(page: Page): Promise<[string, string]> {
  const shown = page.locator("[data-new-login]");
  await expect(shown).toBeVisible({ timeout: 15_000 });
  const username = (await shown.locator("[data-login-username]").innerText()).trim();
  const password = (await shown.locator("[data-login-password]").innerText()).trim();
  expect(username).toMatch(/^layla\.l(\d{3})?$/);
  expect(password).toHaveLength(8);
  await shown.getByText("I wrote it down — continue").click();
  return [username, password];
}
/** Learners sign in with their username and password (their email no longer signs them in). */
const signInWith = async (page: Page, [username, password]: [string, string]) => {
  await page.context().clearCookies();
  await page.goto("/en/student-login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("without a code a learner waits until the Owner approves", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const email = `wait.${Date.now()}@example.test`;
  await reachWelcome(page, email);
  await page.getByRole("button", { name: "Start learning" }).click();
  const login = await takeLogin(page);
  await expect(page).toHaveURL(/\/en\/learner\/pending$/);
  // While waiting, the free placement test is offered.
  await expect(page.locator("[data-pending-test]")).toHaveAttribute("href", "/en/placement");
  // Still waiting: the right password does not let them in, and no portal opens.
  await signInWith(page, login);
  await expect(page.getByText("still waiting for approval")).toBeVisible();
  // Their email no longer signs them in: it already has an account.
  await page.goto("/en/learner");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText("This email already has an account")).toBeVisible();
  await page.goto("/en/student");
  await expect(page).toHaveURL(/\/en$/);

  const owner = await (await browser.newContext()).newPage();
  await signInAsOwner(owner);
  const row = owner.locator(`[data-request="${email}"]`);
  await expect(row).toContainText("Layla Learner");
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row).toHaveCount(0);

  await signInWith(page, login);
  await expect(page).toHaveURL(/\/en\/home$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Welcome, Layla Learner" }),
  ).toBeVisible();

  // The learner is the Owner's alone until the Owner gives them to a teacher, and can be taken back.
  await owner.reload();
  const mine = owner.locator(`[data-learner="${email}"]`);
  await expect(mine).toContainText("Seen by you only");
  await mine.getByRole("checkbox").check();
  const oneTeacher = owner.locator("select[name='to'] option[value^='teacher:']").first();
  await owner.locator("select[name='to']").selectOption(await oneTeacher.getAttribute("value"));
  await owner.locator("[data-place]").click();
  await expect(mine.locator("[data-teachers='1']")).toContainText("Teacher:");
  await owner.locator("[data-unassign]").first().click();
  await expect(mine).toContainText("Seen by you only");
  await page.goto("/en/owner/users");
  await expect(page).toHaveURL(/\/en\/home$/); // a learner never reaches staff pages
});

test("the Owner gives a free trial: the learner is in for 3 days, then waits again", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000); // several sign-ins and redirects
  const db =
    process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  const sql = (q: string) => execFileSync("psql", [db, "-qtAc", q]).toString().trim();
  const email = `trial.${Date.now()}@example.test`;
  await reachWelcome(page, email);
  await page.getByRole("button", { name: "Start learning" }).click();
  const login = await takeLogin(page);
  await expect(page).toHaveURL(/\/en\/learner\/pending$/);

  const owner = await (await browser.newContext()).newPage();
  await signInAsOwner(owner);
  const row = owner.locator(`[data-request="${email}"]`);
  await row.locator("[data-start-trial]").click();
  await expect(row.locator("[data-trial='on']")).toContainText("On a free trial until");
  const days = sql(
    `select round(extract(epoch from (r.trial_ends_at - now())) / 86400) from learner_requests r
     join profiles p on p.id = r.user_id where p.email = '${email}'`,
  );
  expect(days).toBe("3");

  await signInWith(page, login);
  await expect(page).toHaveURL(/\/en\/home$/);
  // The three days pass: the next page says the trial is over, and the account waits again.
  sql(`update learner_requests r set trial_ends_at = now() - interval '1 minute'
       from profiles p where p.id = r.user_id and p.email = '${email}'`);
  await page.goto("/en/student");
  await expect(page.getByText("Your free trial has ended")).toBeVisible();
  await page.goto("/en/student");
  await expect(page).toHaveURL(/\/en$/);
  await owner.reload();
  await expect(row.locator("[data-trial='over']")).toBeVisible();
  // Approving lets them stay for good.
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(row).toHaveCount(0);
  await signInWith(page, login);
  await expect(page).toHaveURL(/\/en\/home$/);
});

test("an invitation code lets a learner in at once, until its places run out", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const owner = await (await browser.newContext()).newPage();
  await signInAsOwner(owner);
  const label = `Evening course ${Date.now()}`;
  await owner.getByLabel("What it is for").fill(label);
  await owner.getByLabel("How many people").fill("1");
  await owner.getByRole("button", { name: "Create a code" }).click();
  const invite = owner.locator(`[data-invite="${label}"]`);
  const code = (await invite.locator(".font-mono").innerText()).trim();
  expect(code).toMatch(/^[A-Z0-9]{8}$/);

  await reachWelcome(page, `code.${Date.now()}@example.test`);
  await page.getByLabel("Invitation code (optional)").fill("WRONG999");
  await page.getByRole("button", { name: "Start learning" }).click();
  await expect(page.getByText("That invitation code is not valid")).toBeVisible();
  await page.getByLabel("Your name").fill("Layla Learner");
  await page.getByLabel("I am 18 or older.").check();
  await page.getByLabel(/I agree that/).check();
  await page.getByLabel("Invitation code (optional)").fill(code.toLowerCase());
  await page.getByRole("button", { name: "Start learning" }).click();
  await takeLogin(page);
  // In at once: the free placement test comes first, and may be skipped.
  await expect(page).toHaveURL(/\/en\/placement$/);
  await page.locator("[data-free-skip]").click();
  await expect(page).toHaveURL(/\/en\/home$/);

  // The one place is taken: the next person with the same code is refused.
  await owner.reload();
  await expect(invite).toContainText("Used: 1/1");
  await expect(invite).toContainText("Used up");
  const second = await (await browser.newContext()).newPage();
  await reachWelcome(second, `late.${Date.now()}@example.test`);
  await second.getByLabel("Invitation code (optional)").fill(code);
  await second.getByRole("button", { name: "Start learning" }).click();
  await expect(second.getByText("That invitation code is not valid")).toBeVisible();
});
