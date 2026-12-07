import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. Three small units on three levels are added for the test.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const unit = (id: string, level: string, n: number) =>
  JSON.stringify({
    id,
    strand: "RW",
    level,
    unit: n,
    title: `Road unit ${n}`,
    passage: { id: "T1", title: "A text", paragraphs: ["Sami reads a book."] },
    comprehension: [
      { id: "Q1", type: "tfng", skill: "detail", stem: "Sami reads.", answer: "True" },
    ],
  });
const UNITS = [
  ["RW-A1-U71", "A1", 71],
  ["RW-A1P-U72", "A1+", 72],
  ["RW-B1-U73", "B1", 73],
] as const;

test("a course's levels are a golden road: finished, here, ahead; each stop leads to its level", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const teacher = sql(
    "select p.id from profiles p join auth.users u on u.id = p.id where u.email = 'teacher@demo.linguapath.test'",
  );
  for (const [id, level, n] of UNITS)
    sql(`insert into course_units (id, strand, level, unit, title, content, hash)
         values ('${id}', 'RW', '${level}', ${n}, 'Road unit ${n}', '${unit(id, level, n)}'::jsonb, 'road')`);
  // The first level is finished.
  sql(`insert into course_unit_progress (student_id, school_id, unit_id, correct, total, completed_at)
       values ('${teacher}', coalesce((select school_id from profiles where id = '${teacher}'),
         (select id from schools where code = 'RIY01')), 'RW-A1-U71', 1, 1, now())`);
  try {
    await signInByEmail(page, "teacher@demo.linguapath.test");
    await page.goto("/en/student/units/RW");
    await expect(page.locator("[data-level-road]")).toContainText("Your golden road");
    await expect(page.locator("[data-level-road]")).toContainText("1 of 3 done");
    const road = page.locator("[data-road-layout]").filter({ visible: true });
    await expect(road).toHaveAttribute("data-road-layout", "across");
    await expect(road.locator("[data-road-stop='A1']")).toHaveAttribute("data-road-state", "done");
    await expect(road.locator("[data-road-stop='A1+']")).toHaveAttribute("data-road-state", "here");
    await expect(road.locator("[data-road-stop='A1+']")).toContainText("You are here");
    await expect(road.locator("[data-road-stop='B1']")).toHaveAttribute("data-road-state", "open");
    await road.locator("[data-road-stop='B1']").click();
    await expect(page).toHaveURL(/#level-B1$/);

    // A phone has the same road, running down the page; no sideways scrolling.
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto("/ar/student/units/RW");
    await expect(page.locator("[data-level-road]")).toContainText("طريقك الذهبي");
    await expect(page.locator("[data-road-layout]").filter({ visible: true })).toHaveAttribute(
      "data-road-layout",
      "down",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    ).toBe(false);
  } finally {
    sql("delete from course_unit_progress where unit_id like 'RW-%-U7%'");
    sql("delete from course_units where hash = 'road'");
  }
});
