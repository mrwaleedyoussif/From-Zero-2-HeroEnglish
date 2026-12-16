import { stepRng } from "../placement/engine/rng.ts";
import { estimate, type Mark } from "./estimate.ts";
import { difficulty, LEVELS, nearestLevel, type Skill } from "./levels.ts";
import { pick, type PoolItem, type Seen } from "./pick.ts";
import { plan } from "./plan.ts";

/** A question that was asked: where it sits on the scale, how it was shown, what was said. */
export interface AskedItem extends Seen {
  level: number;
  skill: Skill;
  p: number;
  /** Option ids in the order shown, and the place (0–3) of the right one. */
  order: string[];
  place: number;
  /** The option chosen; null = "I don't know". */
  choice: string | null;
  right: boolean;
}

/** A question waiting to be answered. Kept on the server: it holds the key. */
export type Queued = Omit<AskedItem, "choice" | "right"> & { answer: string };

export interface SittingState {
  length: number;
  seed: number;
  listening: boolean;
  asked: readonly AskedItem[];
  avoid: ReadonlySet<string>;
  /** The highest level that may be asked (index); none = every level. */
  top?: number;
}

export const marksOf = (asked: readonly AskedItem[]): Mark[] =>
  asked.map((a) => ({ b: difficulty(a.level, a.p), right: a.right }));

/**
 * The questions to ask next (one, or two on a shared text), chosen live. In the tour the level
 * is the tour's; after it, the level nearest to the taker's ability so far, so right answers
 * bring harder questions and wrong answers easier ones.
 */
export function chooseNext(pool: readonly PoolItem[], state: SittingState): PoolItem[] {
  const at = state.asked.length;
  if (at >= state.length) return [];
  const top = state.top ?? LEVELS.length - 1;
  const slots = plan(state.length, state.seed, state.listening, top);
  const slot = slots[at];
  if (!slot) return [];
  const rng = stepRng(state.seed, at);
  const level = slot.level ?? Math.min(top, nearestLevel(estimate(marksOf(state.asked)).theta));
  // A place planned as the second of a pair whose first is already answered: ask one more.
  const size = slot.pair === 1 && at + 1 < state.length ? 2 : 1;
  const want = { skill: slot.skill, level, size } as const;
  const allowed = top < LEVELS.length - 1 ? pool.filter((i) => i.level <= top) : pool;
  const found = pick(allowed, state.asked, want, state.avoid, rng);
  if (found.length > 0 || size === 1) return found;
  return pick(allowed, state.asked, { ...want, size: 1 }, state.avoid, rng);
}
