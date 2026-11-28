import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { signInByEmail } from "./helpers";

// Needs the seeded local Supabase: a shadowing unit is put in for the test and taken out after.
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

const unit = JSON.stringify({
  id: "SH-A1-U07",
  strand: "SH",
  level: "A1",
  unit: 7,
  title: "Read along unit",
  model_text: {
    id: "SH-A1-U07-MOD",
    title: "Say it with me",
    chunks: [
      { id: "SH-A1-U07-CH01", text: "Reem has a new phone.", display: "REEM has a NEW phone. |" },
      { id: "SH-A1-U07-CH02", text: "It is black." },
    ],
  },
});

test("the word the voice is saying lights up in the text", async ({ page }) => {
  sql(`insert into course_units (id, strand, level, unit, title, content, hash)
       values ('SH-A1-U07', 'SH', 'A1', 7, 'Read along unit', '${unit}'::jsonb, 'ral')
       on conflict (id) do nothing`);
  try {
    // A stand-in voice: it starts each sentence and waits to be told which word it is on.
    await page.addInitScript(() => {
      window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => {
        Object.assign(window, { __voice: u });
        u.onstart?.(new Event("start") as SpeechSynthesisEvent);
      };
    });
    const voice = (step: "word" | "end", charIndex = 0) =>
      page.evaluate(
        ([s, c]) => {
          const u = (window as unknown as { __voice: SpeechSynthesisUtterance }).__voice;
          if (s === "end") u.onend?.(new Event("end") as SpeechSynthesisEvent);
          else u.onboundary?.({ name: "word", charIndex: c } as unknown as SpeechSynthesisEvent);
        },
        [step, charIndex] as const,
      );
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto("/en/student/units/SH/SH-A1-U07");
    const first = page.locator("[data-chunk='SH-A1-U07-CH01']");
    const second = page.locator("[data-chunk='SH-A1-U07-CH02']");
    const lit = page.locator("[data-word-now]");
    await expect(lit).toHaveCount(0);

    // The text shows the stress in capitals; the voice says the plain sentence.
    await first.getByRole("button", { name: /^Listen/ }).click();
    await expect(first.locator("[data-word-now]")).toHaveText("REEM");
    await voice("word", 9); // "a"
    await expect(first.locator("[data-word-now]")).toHaveText("a");
    await voice("word", 15); // "phone."
    await expect(first.locator("[data-word-now]")).toHaveText("phone.");
    await expect(lit).toHaveCount(1);
    await voice("end");
    await expect(lit).toHaveCount(0);

    // Another sentence: the light moves there, and only there.
    await second.getByRole("button", { name: /^Listen/ }).click();
    await voice("word", 6); // "black."
    await expect(second.locator("[data-word-now]")).toHaveText("black.");
    await expect(lit).toHaveCount(1);
  } finally {
    sql("delete from course_units where id = 'SH-A1-U07'");
  }
});
