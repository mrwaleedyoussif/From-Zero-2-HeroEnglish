import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the local Supabase and GENERAL_LEARNERS_ENABLED=true. global-setup switches open
// sign-up and "placement test first" off for the other tests; this file switches them on.
test.skip(
  !process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.GENERAL_LEARNERS_ENABLED !== "true",
  "general learners not enabled",
);
test.describe.configure({ mode: "serial" });

const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const SWITCHES =
  "('feature.learnerOpenSignup', 'feature.placementFirst', 'feature.placementApproval')";
let since = "";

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

/** Start the shortest test, answer one question, then let the clock run out: a result at once. */
async function quickTest(page: Page): Promise<string> {
  await page.locator("[data-free-years]").fill("20");
  await page.locator("[data-free-start]").click();
  let id = "";
  for (let n = 1; n <= 2; n++) {
    const q = page.locator(`[data-free-question='${n}']`);
    await expect(q).toBeVisible({ timeout: 20_000 });
    id ||= sql(`select id from free_placement_attempts order by created_at desc limit 1`);
    const key = sql(`select queue->0->>'answer' from free_placement_attempts where id = '${id}'`);
    await q.locator(`[data-free-option='${key}']`).click();
    if (n === 2)
      sql(`update free_placement_attempts set created_at = now() - interval '2 hours'
           where id = '${id}'`);
    await q.locator("[data-free-next]").click();
  }
  await expect(page).toHaveURL(new RegExp(`/en/placement/result/${id}$`), { timeout: 30_000 });
  return `'${id}'`;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  since = sql("select now()");
  if (sql("select count(*) from placement_bank_items") === "0") {
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto("/en/owner/content");
    await owner.locator("[data-bank-run]").click();
    await expect(owner.locator("[data-bank-loaded]")).toHaveAttribute("data-bank-loaded", "4023", {
      timeout: 120_000,
    });
  }
  sql(`delete from visibility_rules where target_key in ${SWITCHES} and note = 'e2e: off'`);
});

test.afterAll(() => {
  sql(`delete from free_placement_attempts where created_at >= '${since}'`);
  sql("delete from rate_limits where key like 'free:%' or key like 'task:%'");
  sql(`insert into learning_approvals (user_id) select id from profiles on conflict do nothing`);
  sql(`insert into visibility_rules (target_key, subject_type, subject_id, effect, note)
       select k, 'plan', p.id, 'hide', 'e2e: off'
       from unnest(array['feature.learnerOpenSignup', 'feature.placementFirst',
                          'feature.placementApproval']) k, plans p
       where p.key = 'free'
       and not exists (select 1 from visibility_rules v where v.target_key = k)`);
});

test("anyone can sign up, takes the placement test, then waits for the Owner to open the lessons", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const email = `open.${Date.now()}@example.test`;
  await page.goto("/en/learner");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText(`We sent a code to ${email}`)).toBeVisible();
  await page.getByLabel("Code from the email").fill(await freshCode(email));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/en\/learner\/welcome$/);
  await page.getByLabel("Your name").fill("Open Learner");
  await page.getByLabel("I am 18 or older.").check();
  await page.getByLabel(/I agree that/).check();
  await page.getByRole("button", { name: "Start learning" }).click();
  // The username and password are shown once, then on.
  await expect(page.locator("[data-new-login]")).toBeVisible({ timeout: 15_000 });
  await page.getByText("I wrote it down — continue").click();

  // No approval needed, no invitation code: in at once, and the test comes first (no skipping).
  await expect(page).toHaveURL(/\/en\/placement$/);
  await expect(page.locator("[data-free-skip]")).toHaveCount(0);
  await page.goto("/en/student/lessons");
  await expect(page).toHaveURL(/\/en\/placement$/);

  await quickTest(page);
  // The result tells the levels; nothing opens until the Owner approves.
  const card = page.locator("[data-your-level]");
  await expect(card).toHaveAttribute("data-waiting", "yes");
  const start = (await card.getAttribute("data-your-level")) ?? "";
  await expect(card.locator("[data-current-level]")).toContainText("Your current level");
  await expect(card.locator("[data-start-level]")).toContainText(start);
  await page.goto("/en/student/lessons");
  await expect(page).toHaveURL(/\/en\/placement\/waiting$/);
  await expect(page.locator("[data-your-level]")).toHaveAttribute("data-your-level", start);

  // The Owner approves: the lessons open at the level the test gave.
  const owner = await (await browser.newContext()).newPage();
  await signInByEmail(owner, "owner@demo.linguapath.test");
  await owner.goto("/en/owner/approvals");
  const row = owner.locator(`[data-approval='waiting'][data-approval-email='${email}']`);
  await expect(row).toContainText(`Starts at: ${start}`);
  await row.locator("[data-approval-open]").click();
  await expect(
    owner.locator(`[data-approval='approved'][data-approval-email='${email}']`),
  ).toBeVisible();
  expect(
    sql(`select count(*) from audit_log a join profiles p on p.id = a.target_id
         where a.action = 'learning.approved' and p.email = '${email}'`),
  ).toBe("1");
  await page.goto("/en/student/lessons");
  await expect(page).toHaveURL(/\/en\/student\/lessons$/);
});

test("a school student without a level takes the test first, then waits for the Owner", async ({
  page,
}) => {
  test.setTimeout(120_000);
  sql(`delete from free_placement_attempts a using profiles p
       where p.id = a.user_id and p.username = 'omar.s'`);
  sql(`delete from learning_approvals a using profiles p
       where p.id = a.user_id and p.username = 'omar.s'`);
  await page.goto("/en/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/placement$/, { timeout: 15_000 });
  await expect(page.locator("[data-free-skip]")).toHaveCount(0);

  await quickTest(page);
  await expect(page.locator("[data-your-level]")).toHaveAttribute("data-waiting", "yes");
  // Nothing opens, and there is no level to pick by hand.
  await expect(page.locator("[data-pick-level]")).toHaveCount(0);
  await page.goto("/en/student");
  await expect(page).toHaveURL(/\/en\/placement\/waiting$/);
  await expect(page.locator("[data-waiting-result]")).toBeVisible();
  sql(`insert into learning_approvals (user_id) select id from profiles where username = 'omar.s'`);
  await page.locator("[data-waiting-check]").click();
  await expect(page).toHaveURL(/\/en\/home$/);
});

test("after the result: a writing task waits for the Owner's approval, a speaking task to say", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.goto("/en/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
  await page.goto("/en/placement");
  const latest = await quickTest(page);
  const result = page.url();

  const writing = page.locator("[data-task='writing']");
  await expect(writing).toHaveAttribute("data-task-status", "new");
  await expect(writing.locator("[data-task-ask]")).toHaveText("Ask for correction ($5)");
  await writing
    .locator("[data-task-text]")
    .fill("My favourite day is Friday because I visit my family.");
  await writing.locator("[data-task-ask]").click();
  await expect(writing).toHaveAttribute("data-task-status", "requested");
  await expect(writing).toContainText("Pay $5 as the school tells you");
  expect(
    sql(`select status || ' ' || price from placement_task_answers
         where attempt_id = ${latest} and kind = 'writing'`),
  ).toBe("requested 5.00");
  // Speaking: a button where the browser can listen, else a note.
  await expect(
    page
      .locator("[data-task='speaking']")
      .locator("[data-task-speak], :text('cannot listen')")
      .first(),
  ).toBeVisible();

  // The result link asks a visitor to sign in; someone else signed in sees the result, not the tasks.
  const other = await (await browser.newContext()).newPage();
  await other.goto(result);
  await expect(other).toHaveURL(/\/en$/);
  await signInByEmail(other, "teacher@demo.linguapath.test");
  await other.goto(result);
  await expect(other.locator("[data-free-result]").first()).toBeVisible();
  await expect(other.locator("[data-free-tasks]")).toHaveCount(0);

  // The Owner: approving needs the AI reader (off here), declining works and is audited.
  const owner = await (await browser.newContext()).newPage();
  await signInByEmail(owner, "owner@demo.linguapath.test");
  await owner.goto("/en/owner/corrections");
  const item = owner
    .locator("[data-correction='requested']")
    .filter({ hasText: "visit my family" });
  await expect(item).toBeVisible();
  await expect(owner.getByText("AI marking is off")).toBeVisible();
  await item.locator("[data-correction-approve]").click();
  await expect(item.getByRole("alert")).toBeVisible();
  await item.getByRole("button", { name: "Not paid: decline" }).click();
  await expect(
    owner.locator("[data-correction='declined']").filter({ hasText: "visit my family" }),
  ).toBeVisible();
  expect(
    sql(`select count(*) from audit_log a join placement_task_answers t on t.id = a.target_id
         where a.action = 'billing.correction_declined' and t.attempt_id = ${latest}`),
  ).toBe("1");

  await page.reload();
  await expect(writing).toHaveAttribute("data-task-status", "declined");
  await expect(writing).toContainText("You can change your writing and ask again.");
});
