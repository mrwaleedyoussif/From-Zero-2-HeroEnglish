import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. A throwaway class is made for the demo teacher.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

test("the Owner alone removes a student from a class, then the whole class", async ({ page }) => {
  test.setTimeout(120_000);
  const since = sql("select now()");
  const teacher = sql("select id from profiles where email = 'teacher@demo.linguapath.test'");
  const omar = sql("select id from profiles where username = 'omar.s'");
  const from = sql(`select class_id from enrolments where student_id = '${omar}' limit 1`);
  const cls = sql(`insert into classes (school_id, grade_id, year_id, code, name)
    select school_id, grade_id, year_id, 'ZZ9', 'Throwaway' from classes where id = '${from}'
    returning id`);
  try {
    sql(`insert into enrolments (student_id, class_id, year_id, school_id)
      select e.student_id, '${cls}', e.year_id, e.school_id from enrolments e
      where e.class_id = '${from}' and e.status = 'active' order by (e.student_id = '${omar}') desc
      limit 2`);
    sql(`insert into teaching_assignments (teacher_id, class_id, school_id)
      select '${teacher}', id, school_id from classes where id = '${cls}'`);
    sql(`insert into user_roles (user_id, role_id, scope_type, scope_id, school_id)
      select '${teacher}', r.id, 'class', c.id, c.school_id
      from roles r, classes c where r.key = 'teacher' and c.id = '${cls}'`);

    await signInByEmail(page, "teacher@demo.linguapath.test");
    // A teacher teaches the class but no longer changes it.
    await page.goto(`/en/teacher/roster?class=${cls}`);
    await expect(page).not.toHaveURL(/roster/);
    await expect(page.locator("a[href$='/teacher/roster']")).toHaveCount(0);
    await page.context().clearCookies();
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto(`/en/owner/roster?class=${cls}`);
    const card = page.locator("[data-roster-class='ZZ9']");
    await expect(card.locator("[data-roster-student]")).toHaveCount(2);

    // Saying no to the question changes nothing.
    page.once("dialog", (d) => d.dismiss());
    await card.locator("[data-roster-student='omar.s'] [data-remove-student]").click();
    await expect(card.locator("[data-roster-student]")).toHaveCount(2);

    page.once("dialog", (d) => {
      expect(d.message()).toContain("from class ZZ9");
      return d.accept();
    });
    await card.locator("[data-roster-student='omar.s'] [data-remove-student]").click();
    await expect(card.locator("[data-roster-student]")).toHaveCount(1);
    expect(
      sql(`select status from enrolments where class_id = '${cls}' and student_id = '${omar}'`),
    ).toBe("left");

    page.once("dialog", (d) => d.accept());
    await card.locator("[data-remove-class]").click();
    await expect(page.locator("[data-roster-class='ZZ9']")).toHaveCount(0);
    expect(sql(`select count(*) from classes where id = '${cls}'`)).toBe("0");
    // The students keep their accounts and their own class; both removals are in the audit log.
    expect(sql(`select status from profiles where id = '${omar}'`)).toBe("active");
    expect(
      sql(`select status from enrolments where class_id = '${from}' and student_id = '${omar}'`),
    ).toBe("active");
    expect(
      sql(`select string_agg(action, ',' order by action) from audit_log
        where created_at >= '${since}' and action like 'class.%'`),
    ).toBe("class.remove,class.remove_student");
  } finally {
    sql(`delete from user_roles where scope_id = '${cls}'`);
    sql(`delete from classes where id = '${cls}'`);
  }
});
