import { expect, test } from "vitest";
import { parentOf } from "./parent-path";

test("up goes one level above, passing over folders without a page", () => {
  expect(parentOf("/student")).toBeUndefined();
  expect(parentOf("/")).toBeUndefined();
  expect(parentOf("/owner/users")).toBe("/owner");
  expect(parentOf("/student/units/RW/RW-A1-U01")).toBe("/student/units/RW");
  expect(parentOf("/student/units/RW")).toBe("/student");
  expect(parentOf("/student/map/tests/MAP-R-G3-A")).toBe("/student/map");
  expect(parentOf("/departments/general")).toBe("/");
});
