import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { makeDocx } from "../src/lib/docx/make-docx";
import { signInByEmail } from "./helpers";

// Needs the app running with STORAGE_DRIVER=fake and FAKE_DRIVE_DIR, plus a seeded local Supabase.
const DRIVE = process.env.FAKE_DRIVE_DIR;
test.skip(process.env.STORAGE_DRIVER !== "fake" || !DRIVE, "fake Drive not configured");
const DB = process.env.SUPABASE_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q: string) => execFileSync("psql", [DB, "-qtAc", q]).toString().trim();

const lesson = (n: number) => ({
  id: `GV-L01-U1-LS${n}`,
  title: n === 1 ? "Meet the Class" : "Questions and Answers",
  objectives: ["Use am, is and are."],
  objectives_ar: ["استخدم am و is و are."],
  vocabulary: [{ word: "happy", definition: "feeling good", arabic: "سعيد" }],
  explanation: {
    text: "Use **am** with I.",
    examples: ["I am Sami."],
    common_errors: [],
    arabic: "",
  },
  texts: [],
  activities: [
    {
      id: `GV-L01-U1-LS${n}-A1`,
      type: "mcq",
      instructions: "Controlled practice: Choose the correct word.",
      items: [{ q: "I ___ ready.", options: ["am", "is", "are", "be"], answer: "am" }],
    },
  ],
  exit_quiz: [{ q: "She ___ happy.", options: ["am", "is", "are", "be"], answer: "is" }],
});
const unit = {
  strand: "grammar_vocabulary",
  level: 1,
  cefr: "A1a",
  unit: 1,
  theme: "Hello, Friends!",
  essential_question: "How do we say hello?",
  lessons: [lesson(1), lesson(2)],
  unit_test: [
    {
      q: "I ___ in Class 3A.",
      options: ["be", "am", "are", "is"],
      answer: "am",
      section: "Part A – Words",
    },
    {
      q: "How old is Adam?",
      options: ["nine", "eight", "seven", "ten"],
      answer: "nine",
      section: "Part B – Read the story",
      text_id: "test-B",
    },
  ],
};
const guide = [
  "Photocopiable Unit Test",
  "Part A – Words",
  "1.\tI ___ in Class 3A.",
  "Part B – Read the story",
  "Read the story.",
  "📖 Adam's New Friend",
  "This is Adam. Adam is nine years old.",
  "2.\tHow old is Adam?",
];

test("a Pathway unit comes in as lessons under its unit and replaces the course's earlier unit", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const folder = join(DRIVE ?? "", "Pathway-GV/Level 01/Unit 1");
  mkdirSync(folder, { recursive: true });
  const name = "Grammar & Vocabulary – Level 1 Unit 1";
  writeFileSync(join(folder, `${name} – JSON.json`), JSON.stringify(unit));
  writeFileSync(join(folder, `${name} – Teacher’s Guide.docx`), makeDocx(guide));
  // The course's earlier unit, without lessons, sits where the first lesson will go.
  sql(
    `insert into course_units (id, strand, level, unit, title, content, hash) values ('LU-A1-U01', 'LU', 'A1', 1, 'Things in My Bag', '{"id":"LU-A1-U01"}', 'x') on conflict (id) do update set status = 'active'`,
  );
  try {
    await signInByEmail(page, "owner@demo.linguapath.test");
    await page.goto("/en/owner/content");
    await page
      .locator("#units-folder")
      .fill(`fake_${Buffer.from("Pathway-GV").toString("base64url")}`);
    await page.getByRole("button", { name: "Import units from Drive" }).click();
    await expect(page.locator("[data-units-imported='3']")).toContainText("3 saved");
    await expect(page.locator("[data-unit-issue]")).toHaveCount(0);
    expect(sql("select status from course_units where id = 'LU-A1-U01'")).toBe("archived");

    // Level → unit → lessons: the unit is open and lists its two lessons and its test.
    await page.goto("/en/student/units/LU");
    const group = page.locator("[data-level='A1'] [data-unit-group='L1-U1']");
    await expect(group).toContainText("Hello, Friends!");
    await expect(group).toContainText("0 of 3 lessons done");
    await expect(group.locator("[data-unit]")).toHaveCount(3);
    await expect(page.locator("[data-unit='LU-A1-U01']")).toHaveCount(0);
    await group.locator("[data-unit='GV-L01-U1-LS2']").click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Lesson 2 · Questions and Answers",
    );
    await expect(page.locator("[data-question='GV-L01-U1-LS2-A1-01']")).toContainText(
      "I ___ ready.",
    );
    // Above the lesson: department, level, unit and lesson.
    await expect(page.locator("[data-unit-trail] li")).toHaveText([
      "Language Usage",
      "Level A1",
      "Unit 1 · Hello, Friends!",
      "Lesson 2",
    ]);
    // Each step of that line leads there: the unit opens the list at this lesson's unit.
    await page.locator("[data-unit-trail] a", { hasText: "Unit 1" }).click();
    await expect(page).toHaveURL(/units\/LU\?at=GV-L01-U1-LS2#unit-open$/);
    await expect(page.locator("details#unit-open")).toContainText("Hello, Friends!");
    await page.goBack();
    // The lesson ends with the way on to the next one.
    await expect(page.locator("[data-next-unit='GV-L01-U1-TEST']")).toContainText("Next lesson");
    await expect(page.locator("[data-next-part]")).toHaveCount(0);

    // The unit test reads its story from the Teacher's Guide.
    await page.goto("/en/student/units/LU/GV-L01-U1-TEST");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Unit 1 Test");
    await expect(page.locator("[data-part='quiz']")).toContainText("Adam is nine years old.");
    // The story can be heard: the whole text, or paragraph by paragraph.
    const story = page.locator("[data-part='quiz'] [data-group]").first();
    await expect(story.getByRole("button", { name: "Listen to the whole text" })).toBeVisible();
    await expect(story.getByRole("button", { name: "Listen to paragraph 1" })).toBeVisible();
  } finally {
    rmSync(join(DRIVE ?? "", "Pathway-GV"), { recursive: true, force: true });
    sql("delete from course_units where strand = 'LU'");
  }
});
