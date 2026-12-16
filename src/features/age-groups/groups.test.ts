import { describe, expect, it } from "vitest";
import { groupTop, lessonsTop } from "./groups";

describe("General English groups", () => {
  it("teach young learners to A2+, teens to B2 and adults to C2", () => {
    expect([groupTop("Y"), groupTop("T"), groupTop("A")]).toEqual(["A2+", "B2", "C2"]);
  });
  it("go up to the placement level when it is higher than the group's top", () => {
    expect(lessonsTop("Y", "B1")).toBe("B1");
    expect(lessonsTop("Y", "A1")).toBe("A2+");
    expect(lessonsTop("T", null)).toBe("B2");
  });
});
