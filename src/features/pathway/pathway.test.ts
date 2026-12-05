import { describe, expect, it } from "vitest";
import { questionsOf, unitSchema } from "@/features/units/schema";
import { groupLessons, lessonOf, lessonTitle, partsOf } from "@/features/units/lessons";
import { toQuestion } from "./questions";
import { guideNameOf, isPathwayUnit, PATHWAY_JSON, sameName } from "./source";
import { guideTestTexts } from "./test-texts";
import { pathwayToUnits } from "./to-units";

const lesson = (n: number) => ({
  id: `RW-L06-U2-LS${n}`,
  title: `Lesson title ${n}`,
  objectives: ["Read a story."],
  objectives_ar: ["اقرأ قصة."],
  vocabulary: [
    { word: "reef", definition: "rocks in the sea", audio_id: `AUD-RW-L06-U2-LS${n}-V01` },
  ],
  explanation: { text: "A **reef** is alive.\n\nRead slowly.", examples: ["One"], arabic: "شرح" },
  texts: [{ id: `TXT-${n}`, title: "The Reef", body: "Para one.\n\nPara two.", glossary: [] }],
  activities: [
    {
      id: `RW-L06-U2-LS${n}-A1`,
      type: "mcq",
      stage: "controlled",
      instructions: "Choose.",
      instructions_ar: "اختر.",
      items: [
        { q: "What is alive?", options: ["a reef", "a rock", "a car", "a pen"], answer: "a" },
      ],
    },
    {
      id: `RW-L06-U2-LS${n}-A2`,
      type: "timed_reading",
      items: [{ q: `TXT-${n}`, answer: "85" }],
    },
    {
      id: `RW-L06-U2-LS${n}-WR`,
      type: "writing",
      instructions: "Write.",
      instructions_ar: "اكتب.",
      prompt: "Write about a reef.",
      min_words: 20,
      max_words: 60,
      checklist: ["Capital letters"],
    },
  ],
  exit_quiz: [{ q: "A reef is ___.", options: ["alive", "dead", "new", "old"], answer: "a" }],
});
const unit = {
  strand: "reading_writing",
  level: 6,
  cefr: "B1b",
  unit: 2,
  theme: "Oceans",
  essential_question: "Why do seas matter?",
  lessons: [1, 2, 3, 4, 5].map(lesson),
  unit_test: [
    { q: "Pick.", options: ["x", "y", "z", "w"], answer: "b", section: "Part A – Words" },
    {
      q: "Who?",
      options: ["x", "y", "z", "w"],
      answer: "c",
      section: "Part B – Read",
      text_id: "test-B",
    },
  ],
};

describe("Pathway units", () => {
  it("recognises a unit file and the guide beside it", () => {
    expect(isPathwayUnit(unit)).toBe(true);
    expect(isPathwayUnit({ id: "RW-A1-U01", strand: "RW" })).toBe(false);
    const name = "Reading & Writing – Level 6 Unit 2 – JSON.json";
    expect(PATHWAY_JSON.test(name)).toBe(true);
    expect(
      sameName("Reading & Writing – Level 6 Unit 2 – Teacher’s Guide.docx", guideNameOf(name)),
    ).toBe(true);
  });

  it("makes five lessons and a unit test that the importer accepts", () => {
    const { docs, problems } = pathwayToUnits(unit, {
      B: { title: "A story", paragraphs: ["Text."] },
    });
    expect(problems).toEqual([]);
    const units = docs.map((d) => unitSchema.parse(d));
    expect(units.map((u) => u.id)).toEqual([
      "RW-L06-U2-LS1",
      "RW-L06-U2-LS2",
      "RW-L06-U2-LS3",
      "RW-L06-U2-LS4",
      "RW-L06-U2-LS5",
      "RW-L06-U2-TEST",
    ]);
    // Level 6 (B1b) comes after Level 5 at the same course level: numbered from 37 on.
    expect(units.map((u) => [u.strand, u.level, u.unit])).toEqual(
      [43, 44, 45, 46, 47, 48].map((n) => ["RW", "B1", n]),
    );
    const first = units[0]!;
    expect(first.part_of).toEqual({ level: 6, unit: 2, title: "Oceans", lesson: 1 });
    expect(first.quiz[0]?.text?.paragraphs).toEqual(["Para one.", "Para two."]);
    expect(questionsOf(first).map((q) => q.id)).toEqual([
      "RW-L06-U2-LS1-A1-01",
      "RW-L06-U2-LS1-X01",
    ]);
    expect(first.writing_task?.word_count).toEqual([20, 60]);
    expect(first.notes.map((n) => n.heading)).toContain("Big question");
    expect(units[1]!.notes.map((n) => n.heading)).not.toContain("Big question");
    expect(units[5]!.quiz[1]?.text?.title).toBe("A story");
  });

  it("leaves out a test part whose text is missing, and says so", () => {
    const { docs, problems } = pathwayToUnits(unit);
    expect(problems).toHaveLength(1);
    expect(unitSchema.parse(docs[5]).quiz).toHaveLength(1);
  });

  it("keeps a test part that asks about an earlier part's text", () => {
    const later = {
      q: "Compare.",
      options: ["x", "y"],
      answer: "a",
      section: "Part D – Check",
      text_id: "test-B",
    };
    const { docs, problems } = pathwayToUnits(
      { ...unit, unit_test: [...unit.unit_test, later] },
      { B: { title: "A story", paragraphs: ["Text."] } },
    );
    expect(problems).toEqual([]);
    const quiz = unitSchema.parse(docs[5]).quiz;
    expect(quiz.map((g) => [g.title, !!g.text])).toEqual([
      ["Part A – Words", false],
      ["Part B – Read", true],
      ["Part D – Check", false],
    ]);
  });

  it("turns each kind of item into a question the app marks", () => {
    const by = (kind: string, item: object) =>
      toQuestion("Q", { q: "Stem", answer: "", ...item }, kind);
    expect(by("mcq", { options: ["am", "is", "are", "be"], answer: "is" })).toMatchObject({
      type: "mcq",
      answer: "b",
    });
    expect(by("mcq", { q: "", options: ["x", "y"], answer: "a" })?.stem).toBe(
      "Choose the correct answer.",
    );
    expect(by("true_false", { options: ["True", "False"], answer: "false" })).toMatchObject({
      type: "mcq",
      answer: "b",
    });
    expect(by("gap_fill", { answer: "name" })).toMatchObject({ type: "cloze", answer: "name" });
    expect(by("open", { answer: "My name is Ali." })).toMatchObject({ type: "short" });
    expect(
      by("order", { options: ["years old", "am", "eight", "I"], answer: "I am eight years old." }),
    ).toMatchObject({
      type: "sequence",
      answer: "d, b, c, a",
    });
    expect(
      by("order", { options: ["is", "My", "name", "Sara."], answer: "b,c,a,d" }),
    ).toMatchObject({ answer: "b, c, a, d" });
    const match = by("match", { options: ["1", "2", "3", "4", "5", "6"], answer: "6" });
    expect(match).toMatchObject({ type: "mcq", answer: "e" });
    expect(Object.keys((match as { options: object }).options)).toHaveLength(5);
    expect(by("timed_reading", { answer: "85" })).toBeNull();
    expect(by("mcq", { options: ["x", "y"], answer: "zzz" })).toBeNull();
  });

  it("reads the unit test's texts from the Teacher's Guide", () => {
    const texts = guideTestTexts([
      "Photocopiable Unit Test",
      "Part A – Words",
      "1.\tPick.",
      "Part B – Read the story",
      "Read the story.",
      "اقرأ القصة.",
      "📖 Adam's New Friend",
      "This is Adam.",
      "Adam is nine.",
      "9.\tHow old is Adam?",
      "Part A – Words",
      "Part B – Read the story",
      "📖 Not this one",
      "Key line",
    ]);
    expect(texts).toEqual({
      B: { title: "Adam's New Friend", paragraphs: ["This is Adam.", "Adam is nine."] },
    });
  });
});

describe("lessons under their units", () => {
  it("knows the unit of a Pathway, Phonics or STEP lesson", () => {
    expect(lessonOf({ part_of: { level: 6, unit: 2, title: "Oceans", lesson: 6 } })).toMatchObject({
      key: "L6-U2",
      test: true,
    });
    expect(
      lessonOf({
        phonics: { level: 1, unit: 2, lesson: 3 },
        topic: "Level 1 (A1a) · Unit 2: My Home",
      }),
    ).toMatchObject({
      key: "L1-U2",
      title: "My Home",
      lesson: 3,
    });
    expect(lessonOf({ step: { unit: 3, lesson: "3.2" } })).toMatchObject({
      key: "U3",
      lesson: 2,
      test: false,
    });
    expect(lessonOf({ step: { unit: 3, lesson: "UR" } })).toMatchObject({ test: true });
    expect(lessonOf({})).toBeNull();
    expect(lessonTitle("U1 · 2. Decode It")).toBe("Decode It");
    expect(lessonTitle("1.2 Nouns")).toBe("1.2 Nouns");
  });

  it("gathers lessons under units and lists a whole unit's parts", () => {
    const card = (id: string, key: string | null) => ({
      id,
      lessonOf: key ? { key, unit: 1, lesson: 1, test: false } : null,
    });
    const out = groupLessons([card("a", "U1"), card("b", "U1"), card("c", null), card("d", "U2")]);
    expect(out.map((o) => ("lessons" in o ? o.lessons.map((l) => l.id) : o.id))).toEqual([
      ["a", "b"],
      "c",
      ["d"],
    ]);
    expect(partsOf({ words: "W1", script: "S", speaking: null, listening: "Q" })).toEqual([
      "words",
      "script",
      "listening",
    ]);
  });
});
