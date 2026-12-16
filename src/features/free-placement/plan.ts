import { mulberry32, type Rng } from "../placement/engine/rng.ts";
import { LEVELS, type Skill } from "./levels.ts";

/**
 * One place in the test. `level` is fixed in the first part (a tour of every level) and left
 * open (null) in the second part, where the level follows the taker's answers. Reading and
 * listening come two questions at a time on one text: `pair` is 1 then 2.
 */
export interface Slot {
  stage: "tour" | "follow";
  skill: Skill;
  level: number | null;
  pair: 0 | 1 | 2;
}

/** Questions per level in the tour: 2 for a 60-question test, up to 5 for 150. */
export const tourPerLevel = (length: number) => Math.max(2, Math.round(length / 30));

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/**
 * The whole test as a list of places, the same every time for one seed. Skills come round in
 * shuffled rounds (grammar and vocabulary one question each; reading and listening two each on
 * a shared text), so every skill is asked again and again and no skill order repeats. The tour gives every level the same number of questions, easiest first.
 */
export function plan(
  length: number,
  seed: number,
  listening: boolean,
  /** The highest level to visit in the tour (young children stop below the top). */
  top: number = LEVELS.length - 1,
): Slot[] {
  const rng = mulberry32(seed);
  const round: Skill[] = listening ? ["GR", "VO", "RD", "LS"] : ["GR", "VO", "RD"];
  const size = (s: Skill) => (s === "RD" || s === "LS" ? 2 : 1);
  let waiting: Skill[] = [];
  let last: Skill | null = null;
  const take = (room: number): Skill => {
    for (;;) {
      const at = waiting.findIndex((s) => size(s) <= room && s !== last);
      const fallback = at >= 0 ? at : waiting.findIndex((s) => size(s) <= room);
      if (fallback >= 0) return (last = waiting.splice(fallback, 1)[0] as Skill);
      waiting = [...waiting, ...shuffled(round, rng)];
    }
  };
  const slots: Slot[] = [];
  const fill = (count: number, stage: Slot["stage"], level: number | null) => {
    for (let room = count; room > 0;) {
      const skill = take(room);
      if (size(skill) === 2)
        slots.push({ stage, skill, level, pair: 1 }, { stage, skill, level, pair: 2 });
      else slots.push({ stage, skill, level, pair: 0 });
      room -= size(skill);
    }
  };
  const each = tourPerLevel(length);
  const levels = Math.min(top, LEVELS.length - 1) + 1;
  for (let level = 0; level < levels; level++) fill(each, "tour", level);
  fill(length - each * levels, "follow", null);
  return slots;
}
