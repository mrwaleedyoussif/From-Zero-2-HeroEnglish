import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Supabase not configured");

const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

const swapCase = (s: string) =>
  [...s].map((c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase())).join("");

async function importCsv(page: Page, csv: string) {
  await page.goto("/en/owner/users/import");
  await expect(async () => {
    await page
      .locator("#csv-file")
      .setInputFiles({ name: "users.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.getByRole("button", { name: "Check file" })).toBeEnabled({ timeout: 1500 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: "Check file" }).click();
}

test("a new student gets an app-made username and password and signs in without a school code", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const school = sql("select id from schools where code = 'RIY01'");
  try {
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto(`/en/owner/users?school=${school}`);
    await page.locator("#student-full_name").fill("Pass Word Test");
    await page.getByRole("button", { name: "Add student" }).click();
    const shown = page.getByRole("status").filter({ hasText: "Write this down" });
    await expect(shown).toBeVisible({ timeout: 15_000 });
    const [, username, password] =
      /(pass\.t(?:\d{3})?) · (\S{8})/.exec(await shown.innerText()) ?? [];
    expect(username).toBeTruthy();

    const student = await (await browser.newContext()).newPage();
    await student.goto("/en/student-login");
    // No school code field until the student says their card has one.
    await expect(student.locator("#schoolCode")).toHaveCount(0);
    await student.getByLabel("Username").fill(username ?? "");
    // Capital and small letters count: the wrong case is refused.
    await student.getByLabel("Password").fill(swapCase(password ?? ""));
    await student.getByRole("button", { name: "Sign in" }).click();
    await expect(student.getByText("Username or password is not right")).toBeVisible();
    await student.getByLabel("Password").fill(password ?? "");
    await student.getByRole("button", { name: "Sign in" }).click();
    await expect(student).toHaveURL(/\/en\/(student|placement)(\/|$)/, { timeout: 15_000 });

    // Older cards still work: school code + username + PIN behind the link.
    const old = await (await browser.newContext()).newPage();
    await old.goto("/en/student-login");
    await old.getByRole("button", { name: "My card has a school code and a PIN" }).click();
    await old.getByLabel("School code").fill("riy01");
    await old.getByLabel("Username").fill("omar.s");
    await old.getByLabel("PIN (6 digits)").fill("246810");
    await old.getByRole("button", { name: "Sign in" }).click();
    await expect(old).toHaveURL(/\/en\/student$/, { timeout: 15_000 });
  } finally {
    sql(
      "delete from auth.users where id in (select id from profiles where full_name = 'Pass Word Test')",
    );
  }
});

test("Andalus staff need an @as.edu.sa email; older ones are listed for the Owner to move", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const csv = [
    "school_name,school_code,full_name,role,class,email",
    "Andalus International Schools Taif,ANDTST,Good Teacher,Teacher,4B,good.t@as.edu.sa",
    "Andalus International Schools Taif,ANDTST,Gmail Teacher,Teacher,4B,gmail.t@gmail.com",
    "Andalus International Schools Taif,ANDTST,No Email Teacher,Teacher,4B,",
  ].join("\n");
  try {
    await signInByEmail(page, "owner@demo.linguapath.test");
    await importCsv(page, csv);
    await expect(
      page.getByText("1 to create · 0 already exist (skipped) · 2 with errors"),
    ).toBeVisible();
    await expect(page.getByText("Andalus staff need a school email (name@as.edu.sa)")).toHaveCount(
      2,
    );
    await page.getByRole("button", { name: "Create 1 accounts" }).click();
    await expect(page.getByText("Done: 1 created, 0 failed.")).toBeVisible();

    // An older account with another address (made before the rule): it keeps working, and is listed.
    sql(
      "update auth.users set email = 'good.t@gmail.com' where id = (select id from profiles where full_name = 'Good Teacher')",
    );
    await page.goto("/en/owner/users");
    const fix = page.locator("[data-school-email-fix]");
    await expect(fix).toContainText("Good Teacher");
    await fix.getByRole("link", { name: "Good Teacher" }).click();
    await expect(page.locator("[data-needs-school-email]")).toHaveText("needs @as.edu.sa");
    const email = page.locator("#staff-email-email");
    await email.fill("good.t@yahoo.com");
    await page.getByRole("button", { name: "Change email" }).click();
    await expect(page.getByText("must use their school email")).toBeVisible();
    await email.fill("good.teacher@as.edu.sa");
    await page.getByRole("button", { name: "Change email" }).click();
    await expect(page.locator("[data-needs-school-email]")).toHaveCount(0, { timeout: 15_000 });
    expect(
      sql(
        "select email from auth.users where id = (select id from profiles where full_name = 'Good Teacher')",
      ),
    ).toBe("good.teacher@as.edu.sa");
    expect(sql("select count(*) from audit_log where action = 'user.email_changed'")).not.toBe("0");
    await page.goto("/en/owner/users");
    await expect(page.locator("[data-school-email-fix]", { hasText: "Good Teacher" })).toHaveCount(
      0,
    );
  } finally {
    const ids = sql(
      "select coalesce(string_agg(quote_literal(p.id::text), ','), '') from profiles p join schools s on s.id = p.school_id where s.code = 'ANDTST'",
    );
    if (ids) sql(`delete from auth.users where id::text in (${ids})`);
    sql("delete from schools where code = 'ANDTST'");
    sql("delete from presence");
  }
});
