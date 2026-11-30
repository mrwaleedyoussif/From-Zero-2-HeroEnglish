import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mockSchema, questionsIn } from "@/features/mocks/schema";
import { isCorrect, questionsOf, unitSchema } from "@/features/units/schema";
import { unitDocsIn } from "@/features/units/read-file";
import { MAP_KEYS, type MapPack } from "./pack";
import { packToMocks, packToUnits, passageText } from "./to-units";

const DIR = "content/map";
const packs = readdirSync(DIR).map(
  (f) => JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as MapPack,
);

describe("the Owner's MAP Growth practice", () => {
  it("has a file for every subject and grade", () => {
    expect(readdirSync(DIR).sort()).toEqual(MAP_KEYS.map((k) => `${k}.json`).sort());
  });

  it("turns every practice unit into a valid course unit, with every question keyed", () => {
    const units = packs.flatMap(packToUnits).map((u) => unitSchema.parse(u));
    expect(units).toHaveLength(61);
    expect(new Set(units.map((u) => u.id)).size).toBe(61);
    // A place (course, level, number) is never used twice.
    expect(new Set(units.map((u) => `${u.strand}|${u.level}|${u.unit}`)).size).toBe(61);
    const questions = units.flatMap(questionsOf);
    // 1,092 items; each of the 4 two-part items gives two questions.
    expect(questions).toHaveLength(1096);
    expect(questions.filter((q) => q.type === "multi")).toHaveLength(7);
    for (const q of questions) expect(isCorrect(q, q.answer)).toBe(true);
  });

  it("turns every practice test into a valid mock exam without a clock", () => {
    const mocks = packs.flatMap(packToMocks).map((m) => mockSchema.parse(m));
    expect(mocks).toHaveLength(70);
    expect(new Set(mocks.map((m) => m.id)).size).toBe(70);
    for (const m of mocks) {
      const qs = m.sections.flatMap(questionsIn);
      expect(m.sections[0]?.minutes).toBe(0);
      expect(qs.map((q) => q.n)).toEqual(qs.map((_, i) => i + 1));
      expect(qs.length).toBeGreaterThanOrEqual(43);
      for (const q of qs) for (const l of q.answer.split(",")) expect(q.options[l]).toBeTruthy();
    }
  });

  it("numbers the paragraphs of a story and keeps a poem in verses", () => {
    const story = passageText({ title: "T", genre: "story", paras: ["**Head**", "One.", "Two."] });
    expect(story.paragraphs).toEqual(["**Head**", "(1) One.", "(2) Two."]);
    const poem = passageText({ title: "P", genre: "poem", poem: true, paras: ["a", "b", "", "c"] });
    expect(poem.paragraphs).toEqual(["a\nb", "c"]);
    const draft = passageText({ title: "D", genre: "draft", intro: "Read it.", paras: ["(1) X."] });
    expect(draft.paragraphs).toEqual(["*Read it.*", "(1) X."]);
  });

  it("is read from a Drive file named by subject and grade", () => {
    const bytes = new Uint8Array(readFileSync(`${DIR}/reading_3.json`));
    const read = unitDocsIn("MAP Test/MAP_Reading_G3.json", bytes);
    expect("docs" in read && [read.docs.length, read.mocks?.length]).toEqual([5, 5]);
    const bad = unitDocsIn("MAP_Reading_G3.json", new TextEncoder().encode('{"grade": 12}'));
    expect(bad).toEqual({
      problem: "needs a subject (reading or language) and a grade from 3 to 9",
    });
  });
});
