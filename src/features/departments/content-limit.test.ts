import { describe, expect, it } from "vitest";
import { limitFrom, picksUnit, showsDepartment, showsUnit } from "./content-limit";

describe("what one student is shown", () => {
  it("no list means everything", () => {
    const none = limitFrom([]);
    expect(none).toBeNull();
    expect(showsDepartment(none, "shadowing")).toBe(true);
    expect(showsUnit(none, "shadowing", { id: "SH-A1-U01", level: "A1" })).toBe(true);
    expect(picksUnit(none, "shadowing", { id: "SH-A1-U01", level: "A1" })).toBe(false);
  });

  const limit = limitFrom([
    { department: "readingWriting", level: null, unit_id: null },
    { department: "shadowing", level: "A2", unit_id: null },
    { department: "languageUsage", level: null, unit_id: "LU-B1-U03" },
  ]);

  it("shows only the listed departments", () => {
    expect(showsDepartment(limit, "readingWriting")).toBe(true);
    expect(showsDepartment(limit, "shadowing")).toBe(true);
    expect(showsDepartment(limit, "handwriting")).toBe(false);
  });

  it("a whole department shows every unit, without picking any out", () => {
    const u = { id: "RW-C2-U09", level: "C2" };
    expect(showsUnit(limit, "readingWriting", u)).toBe(true);
    expect(picksUnit(limit, "readingWriting", u)).toBe(false);
  });

  it("a level or a unit shows just that", () => {
    expect(showsUnit(limit, "shadowing", { id: "SH-A2-U01", level: "A2" })).toBe(true);
    expect(showsUnit(limit, "shadowing", { id: "SH-A1-U01", level: "A1" })).toBe(false);
    expect(picksUnit(limit, "languageUsage", { id: "LU-B1-U03", level: "B1" })).toBe(true);
    expect(showsUnit(limit, "languageUsage", { id: "LU-B1-U04", level: "B1" })).toBe(false);
  });
});
