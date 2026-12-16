import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment so its student is offered the MAP Test department.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

test("the Owner loads the MAP practice; a student does a RIT unit and a practice test", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const since = sql("select now()");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  try {
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto("/en/owner/content");
    await owner.getByRole("button", { name: "Load the MAP practice" }).click();
    // 61 practice units and 70 practice tests.
    await expect(owner.locator("[data-map-loaded='131']")).toContainText("131 saved", {
      timeout: 90_000,
    });

    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });

    // The grade's two subjects: RIT units and five practice tests each.
    await page.goto("/en/student/map");
    const reading = page.locator("[data-subject='reading']");
    await expect(reading.locator("[data-unit]")).toHaveCount(5);
    await expect(reading.locator("[data-mock]")).toHaveCount(5);
    await page.locator("[data-grade='9']").click();
    await expect(page.locator("[data-subject='reading'] [data-unit]")).toHaveCount(3);
    await page.locator("[data-grade='3']").click();

    // A RIT unit: the word asked about stands out, the key never reaches the page.
    await reading.locator("[data-unit='MAP-R-G3-R1']").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Grade 3 Reading · RIT 1 (151–160)",
    );
    const quiz = page.locator("[data-part='quiz']");
    const q = (n: string) => quiz.locator(`[data-question='MAP-R-G3-R1-${n}']`);
    await expect(q("S01-Q1").locator("strong").first()).toHaveText("unlocked");
    await q("S01-Q1")
      .getByRole("button", { name: /not locked/ })
      .click();
    await q("S01-Q2")
      .getByRole("button", { name: /rewrite/ })
      .click();
    // Each practice is checked on its own.
    await quiz.first().getByRole("button", { name: "Submit my answers" }).click();
    await expect(q("S01-Q1").locator("[data-verdict='right']")).toBeVisible();
    await q("S02-Q1")
      .getByRole("button", { name: /unsafe/ })
      .click();
    await q("S02-Q2")
      .getByRole("button", { name: /fill wrongly/ })
      .click();
    await quiz.nth(1).getByRole("button", { name: "Submit my answers" }).click();
    await expect(q("S02-Q2").locator("[data-verdict='wrong']")).toBeVisible();
    await expect(q("S02-Q2")).toContainText("A. fill again");

    // "Choose TWO" takes two answers, and a third is not added.
    await page.goto("/en/student/units/MR/MAP-R-G3-R3");
    const two = page.locator("[data-question]", { hasText: "Which TWO body parts" });
    for (const o of ["its hump", "its wide feet", "its short tail"])
      await two.getByRole("button", { name: new RegExp(o) }).click();
    await expect(two.locator("[aria-pressed='true']")).toHaveCount(2);

    // A practice test: no clock, answers kept, the result by goal area.
    await page.goto("/en/student/map?grade=3");
    await page.locator("[data-mock='MAP-R-G3-A']").click();
    await expect(page.getByText("43 questions · no time limit")).toBeVisible();
    await page.locator("[data-start-mock]").click();
    await expect(page.locator("[data-mock-section='1']")).toBeVisible();
    await expect(page.locator("[data-mock-clock]")).toHaveCount(0);
    await expect(page.locator("[data-question]")).toHaveCount(43);
    await page
      .locator("[data-question='MAP-R-G3-A-Q01']")
      .getByRole("radio", { name: /to practise for the race/ })
      .click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Finish this section" }).click();
    await page.locator("[data-confirm-leave]").click();
    await expect(page.locator("[data-mock-result='1']")).toBeVisible();
    await expect(page.locator("[data-goal-score='LT']")).toContainText("1 / 15");
    await page.goto("/en/student/map?grade=3");
    await expect(page.locator("[data-mock='MAP-R-G3-A']")).toContainText("Best score: 1 / 43");
  } finally {
    sql(`delete from notifications where created_at >= '${since}'`);
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
    sql("delete from mock_exams where id like 'MAP-%'");
    sql("delete from course_units where strand in ('MR', 'ML')");
  }
});
