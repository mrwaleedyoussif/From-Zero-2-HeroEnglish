import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment so its student is offered the MAP Test department.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const keyOf = (id: string) =>
  sql(`select q->>'answer' from mock_exams e, jsonb_array_elements(e.content->'sections') s,
       jsonb_array_elements(s->'groups') g, jsonb_array_elements(g->'questions') q
       where e.id like 'MAP-L-G%' and q->>'id' = '${id}'`);

test("the adaptive MAP test gets harder after a right answer and easier after a wrong one", async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const since = sql("select now()");
  const had = sql("select count(*) from mock_exams where id like 'MAP-%'") !== "0";
  const omar = sql("select id from profiles where username = 'omar.s'");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  try {
    if (!had) {
      const owner = await (await browser.newContext()).newPage();
      await signInByEmail(owner, "owner@demo.linguapath.test");
      await owner.goto("/en/owner/content");
      await owner.getByRole("button", { name: "Load the MAP practice" }).click();
      await expect(owner.locator("[data-map-loaded='131']")).toBeVisible({ timeout: 120_000 });
    }
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });

    await page.goto("/en/student/map?grade=5");
    const card = page.locator("[data-adaptive='language']");
    await expect(card).toContainText("Not taken yet");
    await card.click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Adaptive test · Language Usage · Grade 5",
    );
    await page.locator("[data-start-adaptive]").click();

    // Three right, three wrong, then right and wrong in turn to the end.
    const plan = (i: number) => (i < 3 ? true : i < 6 ? false : i % 2 === 0);
    const shown = page.locator("[data-adaptive-question]");
    for (let i = 0; i < 40; i++) {
      await expect(page.locator(`[data-adaptive-place='${i + 1}']`)).toBeVisible();
      const id = (await shown.getAttribute("data-adaptive-question")) ?? "";
      const key = keyOf(id).split(",");
      expect(key[0]).toMatch(/^[a-e]$/);
      const options = page.locator("[data-adaptive-answer] [aria-checked]");
      const letters = ["a", "b", "c", "d", "e"].slice(0, await options.count());
      // A wrong answer: as many letters as asked for, one of them not in the key.
      const off = letters.filter((l) => !key.includes(l));
      const choice = plan(i) ? key : [...off.slice(0, 1), ...key.slice(1)];
      // The key never reaches the page, and Next waits for an answer.
      await expect(page.locator("[data-adaptive-next]")).toBeDisabled();
      for (const l of choice) await options.nth(letters.indexOf(l)).click();
      await page.locator("[data-adaptive-next]").click();
    }

    // The result: a practice RIT, the goal areas, and the path of 40 questions.
    await expect(page.locator("[data-adaptive-result]")).toBeVisible();
    await expect(page.locator("[data-adaptive-path='40']")).toBeVisible();
    await expect(page.getByText("not an official NWEA score")).toBeVisible();
    const items = JSON.parse(
      sql(`select items from map_adaptive_attempts where student_id = '${omar}'`),
    ) as { level: number; right: boolean }[];
    expect(items).toHaveLength(40);
    expect(items.filter((a) => a.right)).toHaveLength(20);
    // Every step goes the right way: up after a right answer, down after a wrong one.
    for (let i = 1; i < items.length; i++) {
      const [before, now] = [items[i - 1], items[i]];
      if (!before || !now) throw new Error("missing");
      if (before.right) expect(now.level).toBeGreaterThan(before.level);
      else expect(now.level).toBeLessThan(before.level);
    }
    const rit = Number(
      await page.locator("[data-adaptive-result]").getAttribute("data-adaptive-result"),
    );
    expect(rit).toBeGreaterThan(150);
    expect(rit).toBeLessThan(260);

    // Back on the MAP page the card shows the result.
    await page.goto("/en/student/map?grade=5");
    await expect(card).toContainText(`Last result: RIT about ${rit}`);
  } finally {
    sql(`delete from map_adaptive_attempts where student_id = '${omar}'`);
    sql(`delete from notifications where created_at >= '${since}'`);
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
    if (!had) {
      sql("delete from mock_exams where id like 'MAP-%'");
      sql("delete from course_units where strand in ('MR', 'ML')");
    }
  }
});
