import type { Rng } from "../placement/engine/rng.ts";
import { LEVELS, type Skill } from "./levels.ts";

/** A question as the picker sees it: no wording and no key. */
export interface PoolItem {
  id: string;
  level: number;
  skill: Skill;
  sub: string;
  topic: string;
  p: number;
  set: string | null;
}

/** What the picker needs to know about the questions already asked or waiting. */
export interface Seen {
  id: string;
  sub: string;
  topic: string;
  set: string | null;
}

/** Levels to look in, the wanted one first, then its neighbours, nearest first. */
function nearby(level: number, rng: Rng): number[] {
  const out = [level];
  for (let d = 1; d < LEVELS.length; d++) {
    const pair = [level - d, level + d].filter((l) => l >= 0 && l < LEVELS.length);
    out.push(...(pair.length === 2 && rng() < 0.5 ? pair.reverse() : pair));
  }
  return out;
}

function count<T>(list: readonly T[], same: (x: T) => boolean): number {
  return list.reduce((n, x) => n + (same(x) ? 1 : 0), 0);
}

/** The freshest of the candidates: least-asked sub-skill, then an unseen topic, then luck. */
function freshest<T>(list: readonly T[], score: (x: T) => number, rng: Rng): T | undefined {
  let best: T[] = [];
  let low = Infinity;
  for (const x of list) {
    const s = score(x);
    if (s < low) [best, low] = [[x], s];
    else if (s === low) best.push(x);
  }
  return best[Math.floor(rng() * best.length)];
}

/**
 * The next question (or two questions on one text) for a skill, at the wanted level or the
 * nearest level that still has one. Never a question already asked in this test, never a
 * text already used, and, while the bank allows, none of the questions in `avoid` (what this
 * device was asked in earlier tests).
 */
export function pick(
  pool: readonly PoolItem[],
  seen: readonly Seen[],
  want: { skill: Skill; level: number; size: 1 | 2 },
  avoid: ReadonlySet<string>,
  rng: Rng,
): PoolItem[] {
  const usedIds = new Set(seen.map((s) => s.id));
  const usedSets = new Set(seen.map((s) => s.set).filter(Boolean));
  const fresh = (i: PoolItem) =>
    count(seen, (s) => s.sub === i.sub) * 2 + (seen.some((s) => s.topic === i.topic) ? 1 : 0);
  const mine = pool.filter((i) => i.skill === want.skill && !usedIds.has(i.id));
  for (const strict of [true, false]) {
    for (const level of nearby(want.level, rng)) {
      const here = mine.filter((i) => i.level === level && (!strict || !avoid.has(i.id)));
      if (want.size === 1) {
        const one = freshest(
          here.filter((i) => !i.set || !usedSets.has(i.set)),
          fresh,
          rng,
        );
        if (one) return [one];
        continue;
      }
      const bySet = new Map<string, PoolItem[]>();
      for (const i of here)
        if (i.set && !usedSets.has(i.set)) bySet.set(i.set, [...(bySet.get(i.set) ?? []), i]);
      const sets = [...bySet.values()].filter((g) => g.length >= 2);
      const set = freshest(sets, (g) => (seen.some((s) => s.topic === g[0]?.topic) ? 1 : 0), rng);
      // Many short recordings have one question: at the wanted level, one beats a pair elsewhere.
      const single = set ? undefined : freshest([...bySet.values()].flat(), fresh, rng);
      if (single) return [single];
      if (!set) continue;
      const first = freshest(set, fresh, rng) as PoolItem;
      const second = freshest(
        set.filter((i) => i !== first),
        (i) => fresh(i) + (i.sub === first.sub ? 2 : 0),
        rng,
      ) as PoolItem;
      return [first, second].sort((a, b) => a.id.localeCompare(b.id));
    }
  }
  return [];
}
