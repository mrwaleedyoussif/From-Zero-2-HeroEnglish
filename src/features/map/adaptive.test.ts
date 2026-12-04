import { describe, expect, it } from "vitest";
import {
  ADAPTIVE_LENGTH,
  type Asked,
  bandOf,
  goalTally,
  levelOf,
  nextLevel,
  pickNext,
  type PoolItem,
  ritEstimate,
  startLevel,
} from "./adaptive";

const pool: PoolItem[] = [];
for (let level = 1; level <= 7; level++)
  for (let i = 0; i < 45; i++)
    pool.push({
      id: `L${level}-${i}`,
      level,
      goal: ["LT", "IT", "VO"][i % 3] ?? "LT",
      group: `G${level}-${Math.floor(i / 5)}`,
    });
const answer = (p: PoolItem, right: boolean): Asked => ({
  id: p.id,
  level: p.level,
  goal: p.goal,
  choice: "a",
  right,
});

/** A sitting by a learner who gets right everything below `ability`. */
function sit(ability: number, length = ADAPTIVE_LENGTH, items = pool, start = 4) {
  const asked: Asked[] = [];
  while (asked.length < length) {
    const next = pickNext(items, asked, start, "seed");
    if (!next) break;
    asked.push(answer(next, next.level < ability));
  }
  return asked;
}

describe("the adaptive MAP test", () => {
  it("reads a band as a level and back", () => {
    expect(levelOf("151–160")).toBe(1);
    expect(levelOf("171–180")).toBe(3);
    expect(levelOf("241-250")).toBe(10);
    expect(levelOf(undefined)).toBeNull();
    expect(levelOf("easy")).toBeNull();
    expect(bandOf(3)).toEqual({ low: 171, high: 180 });
  });

  it("starts in the middle of the grade's questions", () => {
    expect(startLevel([3, 3, 4, 4, 4, 5, 6])).toBe(4);
    expect(startLevel([2, 3])).toBe(2);
    expect(startLevel([])).toBe(1);
    expect(pickNext(pool, [], 4, "s")?.level).toBe(4);
    expect(nextLevel([1, 2, 6], undefined, 4)).toBe(2);
  });

  it("gives a harder question after a right answer and an easier one after a wrong answer", () => {
    for (const ability of [1, 3, 4.5, 6, 9]) {
      const asked = sit(ability);
      expect(asked).toHaveLength(ADAPTIVE_LENGTH);
      for (let i = 1; i < asked.length; i++) {
        const [before, now] = [asked[i - 1], asked[i]];
        if (!before || !now) throw new Error("missing");
        if (before.right && before.level < 7) expect(now.level).toBe(before.level + 1);
        if (!before.right && before.level > 1) expect(now.level).toBe(before.level - 1);
      }
    }
  });

  it("never asks a question twice", () => {
    const ids = sit(4.5).map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("stays at the edge when there is nothing harder or easier", () => {
    const top = sit(99, 12);
    expect(top.at(-1)?.level).toBe(7);
    const bottom = sit(0, 12);
    expect(bottom.at(-1)?.level).toBe(1);
  });

  it("moves to the nearest level left when a level has run out", () => {
    const thin = pool.filter((p) => p.level !== 5 || p.id === "L5-0");
    const asked = sit(5.5, 12, thin);
    // Level 5 has one question: after it, a wrong answer at 6 goes down to 4, not to 5 again.
    const again = asked.filter((a) => a.level === 5);
    expect(again).toHaveLength(1);
    expect(nextLevel([4, 6], answer({ id: "x", level: 6, goal: "LT", group: "g" }, false), 4)).toBe(
      4,
    );
    expect(nextLevel([6], answer({ id: "x", level: 6, goal: "LT", group: "g" }, false), 4)).toBe(6);
    expect(nextLevel([7], answer({ id: "x", level: 6, goal: "LT", group: "g" }, false), 4)).toBe(7);
    expect(nextLevel([5], answer({ id: "x", level: 6, goal: "LT", group: "g" }, true), 4)).toBe(5);
    expect(nextLevel([], undefined, 4)).toBeNull();
    expect(pickNext([], [], 4, "s")).toBeNull();
  });

  it("keeps to the text being read when it has a question at the wanted level", () => {
    const mixed: PoolItem[] = [
      { id: "a1", level: 3, goal: "LT", group: "A" },
      { id: "a2", level: 4, goal: "LT", group: "A" },
      { id: "b1", level: 4, goal: "IT", group: "B" },
      { id: "b2", level: 4, goal: "VO", group: "B" },
    ];
    const first = mixed[0];
    if (!first) throw new Error("missing");
    expect(pickNext(mixed, [answer(first, true)], 3, "s")?.id).toBe("a2");
  });

  it("spreads the questions over the goal areas", () => {
    const tally = goalTally(sit(4.5), ["LT", "IT", "VO"]);
    for (const g of tally) expect(g.total).toBeGreaterThanOrEqual(10);
    expect(tally.reduce((a, g) => a + g.total, 0)).toBe(ADAPTIVE_LENGTH);
  });

  it("estimates a higher RIT for a stronger learner, near the level they hold", () => {
    const [weak, mid, strong] = [sit(2.5), sit(4.5), sit(6.5)].map(ritEstimate);
    if (weak === null || mid === null || strong === null) throw new Error("no estimate");
    expect(weak ?? 0).toBeLessThan(mid ?? 0);
    expect(mid ?? 0).toBeLessThan(strong ?? 0);
    // Right at level 4 (181–190) and wrong at level 5 (191–200): about 190.
    expect(mid).toBeGreaterThanOrEqual(186);
    expect(mid).toBeLessThanOrEqual(194);
    expect(ritEstimate([])).toBeNull();
    expect(ritEstimate(sit(4.5, 3))).toBeGreaterThan(170);
  });
});
