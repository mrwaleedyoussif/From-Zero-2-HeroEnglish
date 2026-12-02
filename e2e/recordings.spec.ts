import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase and TTS_PROVIDER=fake (a silent stand-in: no credits spent).
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

const unit = JSON.stringify({
  id: "SH-A1-U08",
  strand: "SH",
  level: "A1",
  unit: 8,
  title: "Recorded unit",
  vocabulary: [{ id: "SH-A1-U08-VOC01", word: "camera", definition: "It takes photos." }],
  model_text: {
    id: "SH-A1-U08-MOD",
    title: "Say it with me",
    chunks: [{ id: "SH-A1-U08-CH01", text: "Reem has a new phone." }],
  },
  speaking_task: {
    prompt: { en: "Talk about your phone.", ar: "تحدث عن هاتفك." },
    frames: ["I have a ..."],
  },
});
const clear = () => {
  sql("delete from media_assets where file_name like 'SH-A1-U08-%'");
  sql("delete from course_units where id = 'SH-A1-U08'");
};

test("owner records a unit's voices within a credit limit; the unit then plays them", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await signInByEmail(page, "owner@demo.linguapath.test");
  await page.goto("/en/owner/content");
  const box = page.locator("[data-make-recordings]");
  test.skip((await box.count()) === 0, "recorded voices are switched off on this server");
  clear();
  sql("update course_units set status = 'archived' where status = 'active'");
  sql(`insert into course_units (id, strand, level, unit, title, content, hash)
       values ('SH-A1-U08', 'SH', 'A1', 8, 'Recorded unit', '${unit}'::jsonb, 'rec')`);
  try {
    // Three recordings: "Camera." (7), "Reem has a new phone." (21), "I have a" (8).
    await box.getByRole("button", { name: "Count what is still to record" }).click();
    await expect(box.locator("[data-recordings-plan='3']")).toContainText("about 36 credits");
    // A limit of 10 credits pays for the word only.
    await box.getByLabel("Use at most this many credits now").fill("10");
    await box.getByRole("button", { name: "Start recording" }).click();
    const note = box.locator("[data-recordings-note]");
    await expect(note).toContainText("1 recordings made with 7 credits");
    await expect(note).toContainText("credit limit was reached");
    // Counting again shows only what is left; nothing is recorded twice.
    await box.getByRole("button", { name: "Count what is still to record" }).click();
    await expect(box.locator("[data-recordings-plan='2']")).toContainText("about 29 credits");
    // What exists is counted, and what is left is shown course by course.
    await expect(box.locator("[data-recordings-made='1']")).toContainText(
      "1 recordings are already",
    );
    await expect(box.locator("[data-course='SH']")).toContainText("Shadowing");
    await box.locator("[data-course='SH']").getByRole("checkbox").uncheck();
    await expect(box.locator("[data-recordings-plan='0']")).toBeVisible();
    await box.locator("[data-course='SH']").getByRole("checkbox").check();
    await box.getByRole("button", { name: "Start recording" }).click();
    await expect(note).toContainText("2 recordings made with 29 credits");
    await box.getByRole("button", { name: "Count what is still to record" }).click();
    await expect(box.locator("[data-recordings-plan='0']")).toContainText("Everything is recorded");

    await page.goto("/en/student/units/SH/SH-A1-U08");
    await expect(page.locator("[data-recorded]")).toHaveCount(3);
  } finally {
    clear();
    sql("update course_units set status = 'active' where status = 'archived'");
  }
});
