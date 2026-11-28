import { describe, expect, it } from "vitest";
import { readingIndex, setReading, wordAt, wordAtTime, wordsOf } from "./read-along";

describe("reading along", () => {
  it("counts the words a voice says, not the marks around them", () => {
    expect(wordsOf("HELLO! My NAME is FAHAD. |")).toHaveLength(5);
    expect(wordsOf("I have a ...")).toEqual(["I", "have", "a"]);
    expect(wordsOf("A **key** word.")).toEqual(["A", "key", "word."]);
  });

  it("finds the word at a character of the text", () => {
    const text = "Reem has a new phone.";
    expect(wordAt(text, 0)).toBe(0);
    expect(wordAt(text, 5)).toBe(1);
    expect(wordAt(text, 15)).toBe(4);
  });

  it("moves through a recording word by word, resting at a full stop", () => {
    const text = "Hello. I am new in this class.";
    expect(wordAtTime(text, 0)).toBe(0);
    expect(wordAtTime(text, 1)).toBe(6);
    const steps = Array.from({ length: 50 }, (_, i) => wordAtTime(text, i / 50));
    expect([...new Set(steps)]).toEqual([0, 1, 2, 3, 4, 5, 6]);
    // "Hello." keeps the light longer than a bare five-letter word would.
    expect(steps.filter((s) => s === 0).length).toBeGreaterThan(
      steps.filter((s) => s === 5).length,
    );
  });

  it("lights one word of one text at a time", () => {
    setReading("a", 2);
    expect(readingIndex("a")).toBe(2);
    expect(readingIndex("b")).toBe(-1);
    setReading(null);
    expect(readingIndex("a")).toBe(-1);
  });
});
