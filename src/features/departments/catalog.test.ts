import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ar from "../../../messages/ar.json";
import { applyStates, CATALOG, defaultState, departmentHref, DIVISIONS } from "./catalog";

const GENERAL = [
  "phonics",
  "listeningSpeaking",
  "shadowing",
  "readingWriting",
  "languageUsage",
  "handwriting",
];
const EXAM = ["step", "ielts", "mapTest", "gat", "sat"];

describe("department catalogue", () => {
  it("has two divisions: General English and Exam Preparation", () => {
    const of = (division: string) =>
      CATALOG.filter((d) => d.division === division).map((d) => d.key);
    expect(DIVISIONS).toEqual(["general", "exam"]);
    expect(of("general")).toEqual([...GENERAL, "ghars", "mcgrawHill"]);
    expect(of("exam")).toEqual([...EXAM, "nafs"]);
  });

  it("opens what has lessons, and hides Ghars, McGraw-Hill and NAFS until the Owner chooses", () => {
    expect(CATALOG.filter((d) => defaultState(d) === "open").every(departmentHref)).toBe(true);
    expect(CATALOG.filter((d) => defaultState(d) === "hidden").map((d) => d.key)).toEqual([
      "ghars",
      "mcgrawHill",
      "nafs",
    ]);
    const list = applyStates(new Map());
    expect(list.map((d) => d.key)).toEqual([...GENERAL, ...EXAM]);
    expect(list.filter((d) => d.soon).map((d) => d.key)).toEqual(["ielts", "gat", "sat"]);
  });

  it("follows the Owner's choices for everyone", () => {
    const list = applyStates(
      new Map([
        ["phonics", "hidden"],
        ["step", "soon"],
        ["ghars", "soon"],
      ]),
    );
    expect(list.some((d) => d.key === "phonics")).toBe(false);
    expect(list.find((d) => d.key === "step")?.soon).toBe(true);
    expect(list.find((d) => d.key === "ghars")?.soon).toBe(true);
  });

  it("gives every department a colour of its own", () => {
    const hues = CATALOG.map((d) => d.hue);
    expect(new Set(hues).size).toBe(hues.length);
  });

  it("has a name in both languages for every department, part and division", () => {
    for (const messages of [en, ar]) {
      const names = messages.Departments.names as Record<string, string>;
      const parts = messages.Departments.parts as Record<string, string>;
      for (const d of DIVISIONS) expect(messages.Departments.division[d]).toBeTruthy();
      for (const d of CATALOG) {
        expect(names[d.key], d.key).toBeTruthy();
        for (const p of d.inside ?? []) expect(parts[p], p).toBeTruthy();
      }
    }
  });
});
