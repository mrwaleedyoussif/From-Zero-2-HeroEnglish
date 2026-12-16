import { describe, expect, it } from "vitest";
import { ageGroup } from "./levels";

describe("age groups", () => {
  it("gives children under 12, teenagers 12–17 and adults 18+ their own question set", () => {
    expect([5, 11, 12, 17, 18, 99].map(ageGroup)).toEqual(["Y", "Y", "T", "T", "A", "A"]);
  });
});
