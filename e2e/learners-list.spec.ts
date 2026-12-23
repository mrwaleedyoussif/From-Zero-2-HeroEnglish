import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase. A new learner is added and deleted again at the end.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();
const NAME = "Zed Placement";

test("the Owner adds a learner, puts them in a class, and takes them out", async ({ browser }) => {
  test.setTimeout(150_000);
  const classId = sql("select id from classes where code = '4A'");
  const placed = () =>
    sql(`select s.code || ':' || coalesce(string_agg(c.code, ','), '') from profiles p
      join schools s on s.id = p.school_id
      left join enrolments e on e.student_id = p.id and e.status = 'active'
      left join classes c on c.id = e.class_id
      where p.full_name = '${NAME}' group by s.code`);
  try {
    const owner = await (await browser.newContext()).newPage();
    await signInByEmail(owner, "owner@demo.linguapath.test");
    await owner.goto("/en/owner/learners");
    const add = owner.locator("[data-add-learner]");
    await add.getByLabel("Full name").fill(NAME);
    await add.getByRole("button", { name: "Add a learner" }).click();
    const login = (await add.getByRole("status").locator("[dir='ltr']").innerText()).split(" · ");
    expect(login[1]).toHaveLength(8);
    expect(placed()).toBe("GENERAL:");

    // School and new learners are in the one list; "No class yet" finds the new one.
    await expect(owner.locator("[data-learner]").filter({ hasText: "omar.s" })).toHaveCount(1);
    await owner.locator("[data-learner-filter] select").selectOption("none");
    await owner.locator("[data-learner-filter] button").click();
    await expect(owner).toHaveURL(/in=none/);
    const row = owner.locator("[data-learner]").filter({ hasText: NAME });
    await expect(row).toContainText("No class yet");
    await expect(owner.locator("[data-learner]").filter({ hasText: "omar.s" })).toHaveCount(0);

    // Nothing chosen: a plain message, nobody moves.
    await owner.locator("[data-place]").click();
    await expect(owner.getByText("Tick at least one learner")).toBeVisible();

    await row.getByRole("checkbox").check();
    await owner.locator("select[name='to']").selectOption(classId);
    await owner.locator("[data-place]").click();
    await expect(owner.getByText("The learners were moved.")).toBeVisible();
    expect(placed()).toBe("RIY01:4A");

    // The new learner signs in with the same login and sees the two divisions.
    const page = await (await browser.newContext()).newPage();
    await page.goto("/en");
    await page.locator("#who").fill(login[0] ?? "");
    await page.locator("#pin").fill(login[1] ?? "");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/home$/, { timeout: 15_000 });
    await page.goto("/en/student");
    await expect(page.locator("[data-division-section]")).toHaveCount(2);
    // A class in grade 4 makes them a young learner.
    await expect(page.locator("[data-division-section='general']")).toHaveAttribute(
      "data-group",
      "Y",
    );

    // The class's teacher has them now.
    const teacher = await (await browser.newContext()).newPage();
    await signInByEmail(teacher, "teacher@demo.linguapath.test");
    await teacher.goto(`/en/teacher/monitor?class=${classId}`);
    await expect(teacher.getByText(NAME).first()).toBeVisible();

    await owner.goto(`/en/owner/learners?in=${classId}&q=Zed`);
    await expect(row).toContainText("4A");
    await row.getByRole("checkbox").check();
    await owner.locator("select[name='to']").selectOption("none");
    await owner.locator("[data-place]").click();
    await expect(owner.getByText("The learners were moved.")).toBeVisible();
    expect(placed()).toBe("GENERAL:");
  } finally {
    sql(`delete from auth.users where id in (select id from profiles where full_name = '${NAME}')`);
  }
});
