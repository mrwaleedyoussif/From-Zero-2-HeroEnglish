import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment so its student is offered the Shadowing units.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const unit = (n: number) =>
  JSON.stringify({
    id: `SH-A1-U0${n}`,
    strand: "SH",
    level: "A1",
    unit: n,
    title: `Shadow unit ${n}`,
    model_text: {
      id: `SH-A1-U0${n}-M`,
      title: "A model",
      chunks: [{ id: `SH-A1-U0${n}-CH01`, text: "Reem has a new phone." }],
    },
  });

test("a shadowing unit has a way on: finish it, go to the next unit, and come back", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const since = sql("select now()");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  for (const n of [1, 2])
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('SH-A1-U0${n}', 'SH', 'A1', ${n}, 'Shadow unit ${n}', '${unit(n)}'::jsonb, 'n${n}')`);
  try {
    await page.goto("/en/student-login");
    await page.locator("[data-code-toggle]").click();
    await page.getByLabel("School code").fill("riy01");
    await page.getByLabel("Username").fill("omar.s");
    await page.getByLabel("PIN (6 digits)").fill("246810");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/en\/student$/, { timeout: 15_000 });

    // Nothing to answer here, and the next unit is still closed: one button finishes and moves on.
    await page.goto("/en/student/units/SH/SH-A1-U01");
    await expect(page.locator("[data-next-top]")).toHaveCount(0);
    await page.locator("[data-finish-unit]").click();
    await expect(page).toHaveURL(/\/student\/units\/SH\/SH-A1-U02$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Shadow unit 2");

    // Back in the finished unit, "Next unit" is at the top and at the bottom.
    await page.goto("/en/student/units/SH/SH-A1-U01");
    await expect(page.locator("[data-next-top='SH-A1-U02']")).toContainText("Next unit");
    await expect(page.locator("[data-next-unit='SH-A1-U02']")).toContainText("Next unit");
    await page.locator("[data-next-top='SH-A1-U02']").click();
    await expect(page).toHaveURL(/\/student\/units\/SH\/SH-A1-U02$/);
  } finally {
    sql(`delete from notifications where created_at >= '${since}'`);
    sql("delete from xp_events where source_key like 'unit:SH-A1-U0%'");
    sql("delete from course_units where id in ('SH-A1-U01', 'SH-A1-U02')");
    sql(`update schools set name_en = '${name.replaceAll("'", "''")}' where code = 'RIY01'`);
  }
});
