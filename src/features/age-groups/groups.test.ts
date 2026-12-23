import { describe, expect, it } from "vitest";
import { gradeGroup, groupTop, lessonsTop } from "./groups";

describe("General English groups", () => {
  it("teach young learners to B1, teens to B2+ and adults to C2", () => {
    expect([groupTop("Y"), groupTop("T"), groupTop("A")]).toEqual(["B1", "B2+", "C2"]);
  });
  it("go up to the placement level when it is higher than the group's top", () => {
    expect(lessonsTop("Y", "B2")).toBe("B2");
    expect(lessonsTop("Y", "A1")).toBe("B1");
    expect(lessonsTop("T", null)).toBe("B2+");
  });
  it("follow the school grade: KG to 6 young learners, 7 to 12 teens", () => {
    expect(["KG2", "K", "1", "6", "G4"].map(gradeGroup)).toEqual(["Y", "Y", "Y", "Y", "Y"]);
    expect(["7", "12", "g9"].map(gradeGroup)).toEqual(["T", "T", "T"]);
    expect(["0", "13", "X1"].map(gradeGroup)).toEqual([null, null, null]);
  });
});
