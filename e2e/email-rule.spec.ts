import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase not configured");

const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const PRINCIPAL = "principal@demo.linguapath.test";

/** The rule is off for the other tests (global-setup.ts); this one switches it on. */
const ruleOn = () => sql("delete from visibility_rules where target_key = 'feature.emailRule'");
const ruleOff = () =>
  sql(`insert into visibility_rules (target_key, subject_type, subject_id, effect, note)
       select 'feature.emailRule', 'plan', p.id, 'hide', 'e2e: off' from plans p where p.key = 'free'
       and not exists (select 1 from visibility_rules where target_key = 'feature.emailRule')`);

test("only the Owner and Andalus staff sign in by email; the Owner gives others a username", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const id = sql(`select id from auth.users where email = '${PRINCIPAL}'`);
  const before = sql(`select coalesce(username, '') from profiles where id = '${id}'`);
  try {
    // A principal of a school that is not Andalus, signed in by email while that still worked.
    const principal = await (await browser.newContext()).newPage();
    await signInByEmail(principal, PRINCIPAL);
    ruleOn();
    // Their session ends at once: the next page sends them to sign in.
    await principal.goto("/en/leadership");
    await expect(principal).not.toHaveURL(/\/en\/leadership$/);

    // The Owner still signs in by email.
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto("/en/owner/users");
    const row = page.locator(`[data-blocked="${id}"]`);
    await expect(row).toContainText(PRINCIPAL);
    await row.getByRole("button", { name: "Make username & password" }).click();
    const shown = row.getByRole("status");
    await expect(shown).toBeVisible({ timeout: 15_000 });
    const [, username, password] =
      /([a-z0-9][a-z0-9._-]+) · (\S{8})/.exec(await shown.innerText()) ?? [];
    expect(
      sql("select count(*) from audit_log where action = 'user.switched_to_username'"),
    ).not.toBe("0");

    // The principal now signs in with the username (staff door on the home page).
    await principal.context().clearCookies();
    await principal.goto("/en");
    await principal.locator("[data-door='staff']").click();
    const form = principal.locator("[data-staff-username]");
    await form.getByLabel("Username").fill(username ?? "");
    await form.getByLabel("Password").fill(password ?? "");
    await form.getByRole("button", { name: "Sign in" }).click();
    await expect(principal).toHaveURL(/\/en\/leadership$/, { timeout: 15_000 });
    await page.reload();
    await expect(page.locator(`[data-blocked="${id}"]`)).toHaveCount(0);
  } finally {
    ruleOff();
    // Back to the demo sign-in the other tests use.
    sql(`update auth.users set email = '${PRINCIPAL}' where id = '${id}'`);
    sql(`update auth.identities set identity_data = jsonb_set(identity_data, '{email}', '"${PRINCIPAL}"')
         where user_id = '${id}' and provider = 'email'`);
    sql(`update profiles set username = nullif('${before}', '') where id = '${id}'`);
  }
});
