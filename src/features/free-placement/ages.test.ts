import { describe, expect, it } from "vitest";
import { ageGroup } from "./levels";

describe("age groups", () => {
  it("gives young learners up to 12, teens 13–17 and adults 18+ their own question set", () => {
    expect([5, 11, 12, 13, 17, 18, 99].map(ageGroup)).toEqual(["Y", "Y", "Y", "T", "T", "A", "A"]);
  });
});
