import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mulberry32, stepRng } from "../placement/engine/rng";
import { forAge } from "./ages";
import { estimate } from "./estimate";
import {
  centre,
  chance,
  difficulty,
  LEVELS,
  nearestLevel,
  scoreOf,
  type Age,
  MCQ_SKILLS,
  type Skill,
} from "./levels";
import { arrange, nextPlace } from "./order";
import type { PoolItem } from "./pick";
import { plan, tourPerLevel } from "./plan";
import { summarise } from "./result";
import { type AskedItem, chooseNext } from "./sitting";

interface BankFile {
  items: {
    id: string;
    skill: Skill;
    subskill: string;
    topic: string;
    p: number;
    pool: string;
    age: Age;
    set?: string;
    audio?: string;
  }[];
}
/** The real bank as the public test uses it, for each age group. */
const BANK = LEVELS.flatMap((level, index) => {
  const file = JSON.parse(readFileSync(`content/placement/${level}.json`, "utf8")) as BankFile;
  return file.items
    .filter((i) => i.pool !== "level_test" && !i.audio)
    .map((i) => ({
      id: i.id,
      level: index,
      skill: i.skill,
      sub: i.subskill,
      topic: i.topic,
      p: i.p,
      set: i.set ?? null,
      age: i.age,
    }));
});
const POOL: PoolItem[] = forAge(BANK, "A");

/** A whole sitting by a taker of a given ability, answering as the scale predicts. */
function sit(
  length: number,
  seed: number,
  ability: number,
  listening = true,
  avoid = new Set<string>(),
) {
  const asked: AskedItem[] = [];
  const luck = mulberry32(seed + 99);
  while (asked.length < length) {
    const next = chooseNext(POOL, { length, seed, listening, asked, avoid });
    expect(next.length).toBeGreaterThan(0);
    for (const item of next) {
      const rng = stepRng(seed, asked.length);
      const place = nextPlace(
        asked.map((a) => a.place),
        rng,
      );
      const order = arrange(["o1", "o2", "o3", "o4"], "o2", place, rng);
      const right = luck() < chance(ability, difficulty(item.level, item.p));
      asked.push({ ...item, order, place, choice: right ? "o2" : "o1", right });
    }
  }
  return asked;
}

describe("free placement: plan", () => {
  it("covers every level and every skill at each length", () => {
    for (let length = 60; length <= 150; length += 10) {
      const slots = plan(length, length * 7, true);
      expect(slots).toHaveLength(length);
      const tour = slots.filter((s) => s.stage === "tour");
      for (let level = 0; level < LEVELS.length; level++)
        expect(tour.filter((s) => s.level === level)).toHaveLength(tourPerLevel(length));
      for (const skill of MCQ_SKILLS)
        expect(slots.filter((s) => s.skill === skill).length).toBeGreaterThanOrEqual(7);
      slots.forEach((s, i) => {
        if (s.pair === 1)
          expect(slots[i + 1]).toMatchObject({ pair: 2, skill: s.skill, level: s.level });
      });
    }
  });
  it("asks no listening when the taker has no sound", () => {
    expect(plan(60, 5, false).some((s) => s.skill === "LS")).toBe(false);
  });
  it("differs from one seed to the next", () => {
    const skills = (seed: number) =>
      plan(60, seed, true)
        .map((s) => s.skill)
        .join("");
    expect(skills(1)).not.toBe(skills(2));
  });
});

describe("free placement: answer places", () => {
  it("are balanced and form no pattern over a long test", () => {
    const rng = mulberry32(11);
    const places: number[] = [];
    for (let i = 0; i < 600; i++) places.push(nextPlace(places, rng));
    for (let p = 0; p < 4; p++) {
      const share = places.filter((x) => x === p).length / places.length;
      expect(share).toBeGreaterThan(0.22);
      expect(share).toBeLessThan(0.28);
    }
    for (let i = 3; i < places.length; i++) {
      const [a, b, c, d] = [places[i - 3], places[i - 2], places[i - 1], places[i]] as [
        number,
        number,
        number,
        number,
      ];
      expect(b === c && c === d).toBe(false); // three in a row
      expect(a === c && b === d && a !== b).toBe(false); // A B A B
      expect(Math.abs(b - a) === 1 && b - a === c - b && c - b === d - c).toBe(false); // A B C D
    }
  });
  it("puts the right option where asked and keeps the other three", () => {
    const order = arrange(["o1", "o2", "o3", "o4"], "o3", 0, mulberry32(3));
    expect(order[0]).toBe("o3");
    expect([...order].sort()).toEqual(["o1", "o2", "o3", "o4"]);
  });
});

describe("free placement: a whole sitting on the real bank", () => {
  it("never repeats a question or a text, and pairs share their text", () => {
    const asked = sit(150, 42, centre(4));
    expect(new Set(asked.map((a) => a.id)).size).toBe(150);
    const texts = asked.filter((a) => a.set).map((a) => a.set);
    // A text comes with two questions, or one when its recording has only one.
    for (const t of new Set(texts))
      expect(texts.filter((x) => x === t).length).toBeLessThanOrEqual(2);
    expect(new Set(asked.map((a) => a.level)).size).toBe(LEVELS.length);
    expect(new Set(asked.map((a) => a.skill)).size).toBe(MCQ_SKILLS.length);
  });
  it("follows the taker: after the tour a strong taker gets harder questions", () => {
    const mean = (ability: number) => {
      const rest = sit(90, 8, ability).slice(30);
      return rest.reduce((s, a) => s + a.level, 0) / rest.length;
    };
    expect(mean(centre(8))).toBeGreaterThan(mean(centre(4)) + 2);
    expect(mean(centre(4))).toBeGreaterThan(mean(centre(1)) + 2);
  });
  it("places takers near their true level, at the shortest length too", () => {
    let off = 0;
    let runs = 0;
    for (let level = 0; level < LEVELS.length; level++)
      for (let seed = 1; seed <= 6; seed++) {
        const result = summarise(sit(60, seed * 31 + level, centre(level)));
        expect(Math.abs(result.level - level)).toBeLessThanOrEqual(2);
        off += Math.abs(result.level - level);
        runs++;
      }
    expect(off / runs).toBeLessThan(0.75);
  });
  it("keeps away from what the same device was asked before", () => {
    const first = sit(100, 3, centre(5));
    const again = sit(100, 4, centre(5), true, new Set(first.map((a) => a.id)));
    const before = new Set(first.map((a) => a.id));
    expect(again.filter((a) => before.has(a.id))).toHaveLength(0);
  });
});

describe("free placement: age groups", () => {
  it("asks each group its own questions, and older ones where it has none", () => {
    const young = forAge(BANK, "Y");
    const teens = forAge(BANK, "T");
    const at = (pool: typeof BANK, level: string) =>
      new Set(pool.filter((i) => LEVELS[i.level] === level).map((i) => i.age));
    expect(at(young, "A1")).toEqual(new Set(["Y"]));
    expect(at(young, "B2")).toEqual(new Set(["T"]));
    expect(at(young, "C2")).toEqual(new Set(["A"]));
    expect(at(teens, "C2")).toEqual(new Set(["A"]));
    for (const pool of [young, teens, POOL])
      expect(new Set(pool.map((i) => i.level)).size).toBe(LEVELS.length);
  });
});

describe("free placement: scale and result", () => {
  it("moves up with right answers and down with wrong ones", () => {
    const b = centre(4);
    const up = estimate([
      { b, right: true },
      { b, right: true },
    ]).theta;
    const down = estimate([
      { b, right: false },
      { b, right: false },
    ]).theta;
    expect(up).toBeGreaterThan(down);
    expect(nearestLevel(-99)).toBe(0);
    expect(nearestLevel(99)).toBe(10);
    expect(scoreOf(centre(0))).toBeLessThan(scoreOf(centre(10)));
    expect(scoreOf(-99)).toBe(0);
    expect(scoreOf(99)).toBe(100);
  });
  it("names skills, what to practise and what is already there", () => {
    const result = summarise(sit(60, 77, centre(3), false));
    expect(result.skills.map((s) => s.skill)).not.toContain("LS");
    expect(result.skills).toHaveLength(3);
    expect(result.right).toBe(result.skills.reduce((s, k) => s + k.right, 0));
    expect(result.practise.length).toBeGreaterThan(0);
    expect(new Set(result.practise).size).toBe(result.practise.length);
  });
});
