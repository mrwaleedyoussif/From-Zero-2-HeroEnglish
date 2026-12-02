import { describe, expect, it } from "vitest";
import { dayIn, monthGrid, monthOf } from "./month";

describe("calendar month", () => {
  it("lays a month out in whole weeks from Sunday", () => {
    const g = monthGrid("2026-12"); // 1 December 2026 is a Tuesday
    expect(g.weeks[0]?.map((d) => d.day.slice(8))).toEqual([
      "29",
      "30",
      "01",
      "02",
      "03",
      "04",
      "05",
    ]);
    expect(g.weeks[0]?.map((d) => d.inMonth)).toEqual([false, false, true, true, true, true, true]);
    expect(g.weeks.at(-1)?.at(-1)?.day).toBe("2027-01-02");
    expect([g.prev, g.next, g.first, g.last]).toEqual([
      "2026-11",
      "2027-01",
      "2026-12-01",
      "2026-12-31",
    ]);
    expect(monthGrid("2026-02").weeks).toHaveLength(4); // 1 February 2026 is a Sunday
  });

  it("falls back to this month for anything that is not a month", () => {
    expect(monthOf("2027-03", "2026-12-02")).toBe("2027-03");
    for (const bad of [undefined, "", "2026-13", "2026-00", "x", "1999-01"])
      expect(monthOf(bad, "2026-12-02")).toBe("2026-12");
  });

  it("puts a moment on the day it has in Riyadh", () => {
    expect(dayIn("Asia/Riyadh", "2026-12-02T22:30:00Z")).toBe("2026-12-03");
    expect(dayIn("Asia/Riyadh", "2026-12-02T20:30:00Z")).toBe("2026-12-02");
  });
});
