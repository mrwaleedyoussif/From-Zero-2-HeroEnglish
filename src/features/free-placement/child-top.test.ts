import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forAge } from "./ages";
import { type Age, CHILD_STRETCH, LEVELS, type Skill, topLevelFor } from "./levels";
import type { PoolItem } from "./pick";
import { plan } from "./plan";
import { summarise } from "./result";
import { type AskedItem, chooseNext } from "./sitting";
import { placeLimit, stretching } from "./stretch";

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
const B1 = LEVELS.indexOf("B1");
const B2P = LEVELS.indexOf("B2P");

type Rule = (item: { level: number }, asked: readonly AskedItem[]) => boolean;
const always: Rule = () => true;

/** A taker who answers by `rule` (by default every question right). */
function sitting(pool: PoolItem[], top: number, rule: Rule = always, length = 60) {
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
      asked.push({
        ...item,
        order: ["o1", "o2", "o3", "o4"],
        place: 0,
        choice: "o1",
        right: rule(item, asked),
      });
  }
  return asked;
}

describe("young learners (5–12)", () => {
  it("stop at A2+ up to 12, teens at B2+, adults (and no age) go to C2", () => {
    expect([5, 8, 12].map(topLevelFor)).toEqual([A2P, A2P, A2P]);
    expect([13, 17].map(topLevelFor)).toEqual([B2P, B2P]);
    expect([18, 40, null].map(topLevelFor)).toEqual(Array(3).fill(LEVELS.length - 1));
  });

  it("visit Pre-A1 to A2+ in the tour and get more questions after it", () => {
    const slots = plan(60, 3, true, A2P);
    expect(slots).toHaveLength(60);
    expect(Math.max(...slots.map((s) => s.level ?? -1))).toBe(A2P);
    expect(new Set(slots.flatMap((s) => (s.level === null ? [] : [s.level])))).toEqual(
      new Set([0, 1, 2, 3, 4]),
    );
  });

  it("are asked up to A2+ and placed at A2+ at most while B1 is not reached", () => {
    // 70% right: not enough for the B1 questions.
    const asked = sitting(forAge(BANK, "Y"), A2P, (_, done) => done.length % 10 < 7);
    expect(Math.max(...asked.map((a) => a.level))).toBe(A2P);
    const result = summarise(asked, placeLimit(asked, A2P));
    expect(result.level).toBeLessThanOrEqual(A2P);
    for (const s of result.skills) expect(s.level).toBeLessThanOrEqual(A2P);
  });

  it("with more than 75% right get 10 B1 questions at the end while they keep answering well", () => {
    const asked = sitting(forAge(BANK, "Y"), A2P);
    const b1 = asked.filter((a) => a.level === B1);
    expect(b1.length).toBe(10);
    expect(asked.slice(0, -11).every((a) => a.level <= A2P)).toBe(true);
    expect(Math.max(...asked.map((a) => a.level))).toBe(B1);
    expect(summarise(asked, placeLimit(asked, A2P)).level).toBeLessThanOrEqual(B1);
    expect(summarise(asked, placeLimit(asked, A2P)).level).toBeGreaterThanOrEqual(A2P);
  });

  it("stop after 5 B1 questions when most of those are wrong", () => {
    const asked = sitting(forAge(BANK, "Y"), A2P, (item) => item.level < B1);
    const b1 = asked.filter((a) => a.level === B1);
    expect(b1.length).toBeGreaterThanOrEqual(CHILD_STRETCH.first);
    expect(b1.length).toBeLessThanOrEqual(CHILD_STRETCH.first + 1);
    expect(summarise(asked, placeLimit(asked, A2P)).level).toBeLessThanOrEqual(A2P);
  });

  it("teens are asked and placed up to B2+, and never above", () => {
    const asked = sitting(forAge(BANK, "T"), B2P);
    expect(Math.max(...asked.map((a) => a.level))).toBe(B2P);
    expect(summarise(asked, placeLimit(asked, B2P)).level).toBe(B2P);
  });

  it("older takers never get the B1 part (their test is not limited)", () => {
    expect(stretching([], 60, LEVELS.length - 1)).toBe(false);
    expect(placeLimit([], A2P)).toBe(A2P);
  });
});
