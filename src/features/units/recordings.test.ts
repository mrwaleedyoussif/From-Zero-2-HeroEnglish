import { describe, expect, it } from "vitest";
import { cost, frameText, recordingsOf } from "./recordings";

const unit = {
  id: "LS-A1-U01",
  vocabulary: [
    { id: "LS-A1-U01-VOC01", word: "need" },
    { id: "bad id!", word: "case" },
  ],
  model_text: {
    voice_profile: { gender: "male" },
    chunks: [{ id: "LS-A1-U01-CHK01", text: "Hello! My name is Fahad." }],
  },
  speaking_task: { frames: ["I am from ...", "My name is ____."] },
  script: {
    speakers: [
      { label: "Assistant", voice_profile: { gender: "female" } },
      { label: "Omar", voice_profile: { gender: "male" } },
      { label: "Ali", voice_profile: { gender: "male" } },
    ],
    lines: [
      { speaker: "Assistant", text: "Good morning." },
      { speaker: "Omar", text: "Yes, please." },
      { speaker: "Ali", text: "Me too." },
      { speaker: "Omar", text: "Thanks." },
    ],
  },
  passage: { id: "LS-A1-U01-TXT02", paragraphs: ["A **bold** word.", "12345"] },
};

describe("recordingsOf", () => {
  const all = recordingsOf(unit);
  const by = (id: string) => all.find((r) => r.id === id);

  it("says a word as a tiny sentence and skips ids that are not file names", () => {
    expect(by("LS-A1-U01-VOC01")).toMatchObject({ kind: "words", text: "Need." });
    expect(all.filter((r) => r.kind === "words")).toHaveLength(1);
  });

  it("gives the shadowing model its own gender", () => {
    expect(by("LS-A1-U01-CHK01")).toMatchObject({ kind: "shadow", gender: "male" });
  });

  it("numbers frames and leaves their gaps out", () => {
    expect(by("LS-A1-U01-FRM01")?.text).toBe("I am from");
    expect(frameText("My name is ____.")).toBe("My name is.");
  });

  it("keeps one voice for each speaker, different for two of the same gender", () => {
    expect(by("LS-A1-U01-LIN01")).toMatchObject({ gender: "female", slot: 0 });
    expect(by("LS-A1-U01-LIN02")).toMatchObject({ gender: "male", slot: 0 });
    expect(by("LS-A1-U01-LIN03")).toMatchObject({ gender: "male", slot: 1 });
    expect(by("LS-A1-U01-LIN04")).toMatchObject({ gender: "male", slot: 0 });
  });

  it("records each paragraph without its marks, and nothing that has no words", () => {
    expect(by("LS-A1-U01-TXT02-P01")?.text).toBe("A bold word.");
    expect(by("LS-A1-U01-TXT02-P02")).toBeUndefined();
  });

  it("costs one credit for each character", () => {
    expect(cost([{ text: "abc" }, { text: "de" }])).toBe(5);
  });

  it("records a lesson's quiz texts under the unit's id, but not exam texts", () => {
    const quiz = [{ text: { id: "AUD-T1", paragraphs: ["Adam is nine."] } }];
    expect(recordingsOf({ id: "RW-L01-U1-LS1", quiz })).toEqual([
      expect.objectContaining({ id: "RW-L01-U1-LS1-AUD-T1-P01", kind: "texts" }),
    ]);
    expect(recordingsOf({ id: "ST-U1", quiz, step: {} })).toEqual([]);
  });
});
