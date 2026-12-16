import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forAge } from "./ages";
import { type Age, LEVELS, type Skill, topLevelFor } from "./levels";
import type { PoolItem } from "./pick";
import { plan } from "./plan";
import { summarise } from "./result";
import { type AskedItem, chooseNext } from "./sitting";

interface BankFile {
  items: {
    id: string;
    skill: Skill;
    subskill: string;
    topic: string;
    p: number;
    age: Age;
    set?: string;
  }[];
}
const BANK = LEVELS.flatMap((level, index) =>
  (JSON.parse(readFileSync(`content/placement/${level}.json`, "utf8")) as BankFile).items.map(
    (i) => ({
      id: i.id,
      level: index,
      skill: i.skill,
      sub: i.subskill,
      topic: i.topic,
      p: i.p,
      set: i.set ?? null,
      age: i.age,
    }),
  ),
);
const A2P = LEVELS.indexOf("A2P");

/** A taker who gets every question right: the test climbs as high as it may. */
function strongSitting(pool: PoolItem[], top: number, length = 60) {
  const asked: AskedItem[] = [];
  while (asked.length < length) {
    const next = chooseNext(pool, {
      length,
      seed: 7,
      listening: true,
      asked,
      avoid: new Set(),
      top,
    });
    expect(next.length).toBeGreaterThan(0);
    for (const item of next)
      asked.push({ ...item, order: ["o1", "o2", "o3", "o4"], place: 0, choice: "o1", right: true });
  }
  return asked;
}

describe("young children (5–10)", () => {
  it("stop at A2+; from 11 on (and with no age) every level is open", () => {
    expect([5, 8, 10].map(topLevelFor)).toEqual([A2P, A2P, A2P]);
    expect([11, 17, 40, null].map(topLevelFor)).toEqual(Array(4).fill(LEVELS.length - 1));
  });

  it("visit Pre-A1 to A2+ in the tour and get more questions after it", () => {
    const slots = plan(60, 3, true, A2P);
    expect(slots).toHaveLength(60);
    expect(Math.max(...slots.map((s) => s.level ?? -1))).toBe(A2P);
    expect(new Set(slots.flatMap((s) => (s.level === null ? [] : [s.level])))).toEqual(
      new Set([0, 1, 2, 3, 4]),
    );
  });

  it("are never asked above A2+ and are placed at A2+ at most, even with every answer right", () => {
    const asked = strongSitting(forAge(BANK, "Y"), A2P);
    expect(Math.max(...asked.map((a) => a.level))).toBe(A2P);
    const result = summarise(asked, A2P);
    expect(result.level).toBe(A2P);
    for (const s of result.skills) expect(s.level).toBeLessThanOrEqual(A2P);
    // Without the limit the same answers would place higher.
    expect(summarise(asked).level).toBeGreaterThan(A2P);
  });
});
