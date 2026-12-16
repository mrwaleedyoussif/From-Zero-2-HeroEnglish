import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The Owner loads the placement bank that comes with the app;
// then someone with an account takes the shortest test (60 questions): it is free, but only
// for people who signed up.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const sitting = "(select * from free_placement_attempts order by created_at desc limit 1) s";

test("a signed-up person takes the free placement test: live questions, every level and skill, a result in circles", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const since = sql("select now()");
  try {
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto("/en/owner/content");
    await owner.locator("[data-bank-run]").click();
    await expect(owner.locator("[data-bank-loaded]")).toHaveAttribute("data-bank-loaded", "4023", {
      timeout: 120_000,
    });
    expect(sql("select count(*) from placement_bank_items where status = 'active'")).toBe("3500");

    // No account: the home page leads to the test, which asks to sign up first.
    const page = await (await browser.newContext()).newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en");
    await page.locator("[data-free-link]").click();
    await expect(page).toHaveURL(/\/en\/placement$/);
    await expect(page.locator("[data-free-signup]")).toContainText("Sign up free");
    await expect(page.locator("[data-free-start]")).toHaveCount(0);
    await page.goto("/en/placement/test");
    await expect(page).toHaveURL(/\/en\/placement$/);
    // With an account the test opens.
    await signInByEmail(page, "teacher@demo.linguapath.test");
    await page.goto("/en/placement");
    await expect(page.locator("[data-free-chosen]")).toHaveAttribute("data-free-chosen", "60");
    await expect(page.locator("[data-free-chosen]")).toContainText("60 questions · 60 minutes");
    // The age picks the question set: 9 → children, 20 → adults.
    await page.locator("[data-free-years]").fill("9");
    await expect(page.locator("[data-free-group]")).toHaveAttribute("data-free-group", "Y");
    await expect(page.locator("[data-free-child-top]")).toContainText("up to level A2+");
    await page.locator("[data-free-years]").fill("20");
    await expect(page.locator("[data-free-group]")).toContainText("adults (18+)");
    await expect(page.locator("[data-free-child-top]")).toHaveCount(0);
    await expect(page.locator("[data-free-start]")).toHaveText("Start the test");
    await page.locator("[data-free-start]").click();
    await expect(page).toHaveURL(/\/en\/placement\/test$/, { timeout: 30_000 });
    expect(sql(`select age || ' ' || age_years from ${sitting}`)).toBe("A 20");

    // Right answers for the first 36 questions, then "I don't know": the key is read from the
    // database, because the page never holds it.
    for (let n = 1; n <= 60; n++) {
      const q = page.locator(`[data-free-question='${n}']`);
      await expect(q).toBeVisible({ timeout: 20_000 });
      if (n === 1) expect(await page.content()).not.toContain('"answer"');
      // The skill and the level of the question, in its top corner.
      const tag = q.locator("[data-free-tag]");
      await expect(tag).toContainText(
        /(Language Usage: (Grammar|Vocabulary)|Reading|Listening)Level (Pre-A1|A1\+?|A2\+?|B1\+?|B2\+?|C1|C2)/,
      );
      // One minute for each question, counting down.
      if (n === 1) await expect(q.locator("[data-free-clock]")).toContainText(/^.*5\d:\d\d/);
      if (n === 5) {
        // Leaving and coming back lands on the same question.
        await page.goto("/en/placement");
        await expect(page.locator("[data-free-resume]")).toContainText("question 5 of 60");
        await page.locator("[data-free-continue]").click();
        await expect(q).toBeVisible({ timeout: 20_000 });
      }
      const key = sql(`select queue->0->>'answer' from ${sitting}`);
      await q.locator(`[data-free-option='${n <= 36 ? key : "skip"}']`).click();
      await q.locator("[data-free-next]").click();
    }

    await expect(page).toHaveURL(/\/en\/placement\/result\//, { timeout: 30_000 });
    await expect(page.locator("[data-free-result]")).toBeVisible();
    await expect(page.locator("[data-free-ring='level']")).toBeVisible();
    await expect(page.locator("[data-free-ring='overall']")).toBeVisible();
    for (const skill of ["GR", "VO", "RD", "LS"])
      await expect(page.locator(`[data-free-ring='${skill}']`)).toBeVisible();
    await expect(page.locator("[data-free-right]")).toContainText("36 of 60 right");
    await expect(page.locator("[data-free-feedback]")).toContainText("Your level is");
    await page.locator("[data-free-review] summary").click();
    await expect(page.locator("[data-free-review] li[data-right]")).toHaveCount(60);
    await expect(page.locator("[data-free-review] li[data-right='true']")).toHaveCount(36);

    // What was asked: 60 different questions, from all eleven levels and all four skills, with
    // the right answer in no place three times running.
    const asked = JSON.parse(sql(`select items from ${sitting}`)) as {
      id: string;
      level: number;
      skill: string;
      place: number;
    }[];
    expect(new Set(asked.map((a) => a.id)).size).toBe(60);
    expect(new Set(asked.map((a) => a.level)).size).toBe(11);
    expect(new Set(asked.map((a) => a.skill)).size).toBe(4);
    asked.forEach((a, i) => {
      if (i >= 2)
        expect(asked[i - 1]?.place === a.place && asked[i - 2]?.place === a.place).toBe(false);
    });
    // After the tour of every level (22 questions), the level follows the answers: up while
    // they are right, down once they are not.
    const mean = (list: typeof asked) => list.reduce((s, a) => s + a.level, 0) / list.length;
    // (The draw is random, so the margin is small: the last questions sit clearly lower.)
    expect(mean(asked.slice(24, 36))).toBeGreaterThan(mean(asked.slice(-6)) + 0.4);

    // The result page also reads in Arabic, right to left.
    await page.goto(page.url().replace("/en/", "/ar/"));
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("[data-free-result]")).toContainText("نتيجتك");
  } finally {
    sql(`delete from free_placement_attempts where created_at >= '${since}'`);
    sql("delete from rate_limits where key like 'free:%'");
  }
});

test("the clock ends the free placement test with the answers given so far", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const page = await (await browser.newContext()).newPage();
  await signInByEmail(page, "teacher@demo.linguapath.test");
  await page.goto("/en/placement");
  await page.locator("[data-free-years]").fill("20");
  await page.locator("[data-free-start]").click();
  for (let n = 1; n <= 4; n++) {
    const q = page.locator(`[data-free-question='${n}']`);
    await expect(q).toBeVisible({ timeout: 20_000 });
    const key = sql(`select queue->0->>'answer' from ${sitting}`);
    await q.locator(`[data-free-option='${key}']`).click();
    // The fourth answer arrives long after the hour is over: it does not count.
    if (n === 4)
      sql(
        `update free_placement_attempts set created_at = now() - interval '2 hours' where id = (select id from ${sitting})`,
      );
    await q.locator("[data-free-next]").click();
  }
  await expect(page).toHaveURL(/\/en\/placement\/result\//, { timeout: 30_000 });
  await expect(page.locator("[data-free-timeup]")).toContainText("3 of 60");
  await expect(page.locator("[data-free-right]")).toContainText("3 of 3 right");

  // With the clock at its last seconds the page ends the test by itself.
  await page.goto("/en/placement");
  await page.locator("[data-free-years]").fill("20");
  await page.locator("[data-free-start]").click();
  const first = page.locator("[data-free-question='1']");
  await expect(first).toBeVisible({ timeout: 20_000 });
  await first.locator("[data-free-option='skip']").click();
  await first.locator("[data-free-next]").click();
  await expect(page.locator("[data-free-question='2']")).toBeVisible({ timeout: 20_000 });
  sql(
    `update free_placement_attempts set created_at = now() - interval '59 minutes 56 seconds' where id = (select id from ${sitting})`,
  );
  await page.reload();
  await expect(page.locator("[data-free-clock]")).toBeVisible();
  await expect(page).toHaveURL(/\/en\/placement\/result\//, { timeout: 30_000 });
  await expect(page.locator("[data-free-timeup]")).toContainText("1 of 60");
});
