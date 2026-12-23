import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. The demo school is renamed to an Andalus International one
// for a moment, so the demo student sees that list; everything is put back afterwards.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const UNITS = [
  ["RW-A1-U71", "A1"],
  ["RW-A2P-U71", "A2+"],
  ["RW-B1-U71", "B1"],
  ["RW-B2P-U71", "B2+"],
  ["RW-C1-U71", "C1"],
] as const;

async function signInStudent(page: Page) {
  await page.goto("/en/student-login");
  await page.locator("[data-code-toggle]").click();
  await page.getByLabel("School code").fill("riy01");
  await page.getByLabel("Username").fill("omar.s");
  await page.getByLabel("PIN (6 digits)").fill("246810");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
}

const shown = async (page: Page) => {
  await page.goto("/en/student/units/RW");
  await expect(page.locator("[data-unit='RW-A1-U71']")).toBeVisible();
  const out: string[] = [];
  for (const [id] of UNITS) if (await page.locator(`[data-unit='${id}']`).count()) out.push(id);
  return out;
};

test("the student's page: Exam Preparation and General English at the group's levels", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const name = sql("select name_en from schools where code = 'RIY01'");
  const omar = sql("select id from profiles where username = 'omar.s'");
  sql("update schools set name_en = 'Andalus International School Riyadh' where code = 'RIY01'");
  for (const [id, level] of UNITS)
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('${id}', 'RW', '${level}', 71, 'Group ${level}', '{}'::jsonb, '${id}')
         on conflict (id) do nothing`);
  try {
    const page = await (await browser.newContext()).newPage();
    await signInStudent(page);
    // Two divisions, then the school's own departments.
    const exam = page.locator("[data-division-section='exam']");
    await expect(exam).toContainText("Exam Preparation");
    await expect(exam.locator("[data-department]")).toHaveCount(5);
    const keys = await exam
      .locator("[data-department]")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-department")));
    expect(keys).toEqual(["step", "ielts", "mapTest", "gat", "sat"]);
    const general = page.locator("[data-division-section='general']");
    await expect(general).toContainText("General English");
    await expect(general.locator("[data-department='readingWriting']")).toBeVisible();
    await expect(page.locator("[data-division-section='school']")).toContainText("Ghars");
    // Omar is in grade 4: a young learner, up to B1.
    const young = ["RW-A1-U71", "RW-A2P-U71", "RW-B1-U71"];
    await expect(general).toHaveAttribute("data-group", "Y");
    expect(await shown(page)).toEqual(young);

    // The Owner makes him a teen (up to B2+), then an adult (every level).
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    for (const [group, ids] of [
      ["T", [...young, "RW-B2P-U71"]],
      ["A", UNITS.map(([id]) => id)],
    ] as const) {
      await owner.goto(`/en/owner/users/${omar}`);
      const form = owner.locator("[data-learner-group]");
      await form.locator("select[name='group']").selectOption(group);
      await form.locator("[data-learner-group-save]").click();
      await expect(owner.locator(`[data-learner-group='${group}']`)).toBeVisible();
      await page.goto("/en/student");
      await expect(general).toHaveAttribute("data-group", group);
      expect(await shown(page)).toEqual(ids);
    }
    expect(
      sql(`select count(*) from audit_log where action = 'learner_group.set'
           and target_id = '${omar}'`),
    ).toBe("2");

    // Staff see General English divided into the three stages, each with its own levels.
    await owner.goto("/en/student");
    await expect(owner.locator("[data-stage]")).toHaveCount(3);
    await owner.locator("[data-stage='T'] summary").click();
    await owner.locator("[data-stage='T'] [data-department='readingWriting'] a").click();
    await expect(owner).toHaveURL(/\/student\/units\/RW\?stage=T$/);
    await expect(owner.locator("[data-unit='RW-B2P-U71']")).toBeVisible();
    await expect(owner.locator("[data-unit='RW-C1-U71']")).toHaveCount(0);
    await owner.locator("[data-stage-link='Y']").click();
    await expect(owner.locator("[data-unit='RW-B2P-U71']")).toHaveCount(0);
    await expect(owner.locator("[data-unit='RW-B1-U71']")).toBeVisible();
  } finally {
    sql(`delete from learner_groups where user_id = '${omar}'`);
    sql(`delete from course_units where id like 'RW-%-U71'`);
    sql(`update schools set name_en = '${name.replace(/'/g, "''")}' where code = 'RIY01'`);
  }
});
