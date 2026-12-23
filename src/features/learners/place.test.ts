import { describe, expect, it } from "vitest";
import { NO_CLASS, readPlace, TEACHER } from "./place";

const id = "0b8f7c7e-1111-4222-8333-444455556666";

describe("where learners are moved", () => {
  it("reads a class, no class, or one teacher", () => {
    expect(readPlace(id)).toEqual({ class: id });
    expect(readPlace(NO_CLASS)).toBe("none");
    expect(readPlace(`${TEACHER}${id}`)).toEqual({ teacher: id });
  });
  it("refuses an empty or unknown choice", () => {
    for (const v of ["", null, undefined, "teacher:", "teacher:x", "1", `x${id}`])
      expect(readPlace(v)).toBeNull();
  });
});
