import { CHILD_STRETCH, LEVELS } from "./levels.ts";
import type { AskedItem } from "./sitting.ts";

const STRETCH_LEVEL = LEVELS.indexOf(CHILD_STRETCH.level);

/**
 * Young children's test stops at A2+, but one who gets more than 75% right there is given B1
 * questions in the last places of the test: at least 5, and up to 10 while they keep getting
 * most of them right. Only for a test with a lower limit (top) just below B1.
 */
export function stretching(asked: readonly AskedItem[], length: number, top: number): boolean {
  const done = stretchAsked(asked, length, top);
  if (done === null) return false;
  if (done.length < CHILD_STRETCH.first) return true;
  if (done.length >= CHILD_STRETCH.most) return false;
  return done.filter((a) => a.right).length / done.length >= CHILD_STRETCH.keep;
}

/**
 * The B1 questions asked so far in the last part, or null when that part is not (or no longer)
 * for this taker. The second question on a text begun just before the last part belongs to the
 * part before.
 */
export function stretchAsked(
  asked: readonly AskedItem[],
  length: number,
  top: number,
): AskedItem[] | null {
  if (top !== STRETCH_LEVEL - 1) return null;
  const start = length - CHILD_STRETCH.most;
  if (asked.length < start) return null;
  const before = asked.slice(0, start);
  const right = before.filter((a) => a.right).length;
  if (before.length === 0 || right / before.length <= CHILD_STRETCH.above) return null;
  const set = asked[start - 1]?.set;
  const from = set && asked[start]?.set === set ? start + 1 : start;
  const after = asked.slice(from);
  // Once a question below B1 came back, the B1 part is over.
  return after.every((a) => a.level === STRETCH_LEVEL) ? after : null;
}

/**
 * The highest level a taker may be placed at: B1 once a child has answered most of their B1
 * questions right (at least 60%), otherwise their limit.
 */
export function placeLimit(asked: readonly AskedItem[], top: number): number {
  if (top !== STRETCH_LEVEL - 1) return top;
  const b1 = asked.filter((a) => a.level === STRETCH_LEVEL);
  if (b1.length === 0) return top;
  return b1.filter((a) => a.right).length / b1.length >= CHILD_STRETCH.keep ? STRETCH_LEVEL : top;
}

export { STRETCH_LEVEL };
