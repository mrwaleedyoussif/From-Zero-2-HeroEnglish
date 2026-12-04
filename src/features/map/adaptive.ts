/**
 * The adaptive MAP practice test, as plain rules with no database: one question at a time,
 * a harder one after a right answer and an easier one after a wrong answer. "Harder" and
 * "easier" are the questions' RIT bands (ten points each: 151–160 is level 1).
 */
export const ADAPTIVE_LENGTH = 40;
/** The first answers are the climb to the learner's level: the estimate leaves them out. */
const WARM_UP = 5;

export interface PoolItem {
  id: string;
  level: number;
  goal: string;
  /** The text (or word list) a question belongs to: staying in it saves reading. */
  group: string;
}
export interface Asked {
  id: string;
  level: number;
  goal: string;
  choice: string;
  right: boolean;
}

/** "171–180" → 3. Null when the band cannot be read. */
export function levelOf(band: string | undefined): number | null {
  const low = Number(/\d{3}/.exec(band ?? "")?.[0]);
  return low >= 101 ? Math.round((low - 151) / 10) + 1 : null;
}
/** Level 3 → 171 to 180. */
export const bandOf = (level: number) => ({ low: 141 + level * 10, high: 150 + level * 10 });

/** The middle level of a set of questions: where a learner of that grade starts. */
export function startLevel(levels: number[]): number {
  const sorted = [...levels].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 1;
}

/** A steady number from a text, so one sitting always picks the same way. */
function mix(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The level the next question should have: one step up after a right answer, one step down
 * after a wrong one. At the top (or bottom) of what is left it stays as close as it can.
 */
export function nextLevel(free: number[], last: Asked | undefined, start: number): number | null {
  const levels = [...new Set(free)].sort((a, b) => a - b);
  if (levels.length === 0) return null;
  if (!last)
    return levels.reduce((best, l) => (Math.abs(l - start) < Math.abs(best - start) ? l : best));
  const up = levels.find((l) => l > last.level);
  const down = levels.findLast((l) => l < last.level);
  const same = levels.includes(last.level) ? last.level : undefined;
  return (last.right ? (up ?? same ?? down) : (down ?? same ?? up)) ?? null;
}

/**
 * The next question: at the wanted level, first from the text the learner is already reading,
 * then from the goal area asked least so far.
 */
export function pickNext(
  pool: PoolItem[],
  asked: Asked[],
  start: number,
  seed: string,
): PoolItem | null {
  const used = new Set(asked.map((a) => a.id));
  const free = pool.filter((p) => !used.has(p.id));
  const last = asked.at(-1);
  const want = nextLevel(
    free.map((p) => p.level),
    last,
    start,
  );
  if (want === null) return null;
  const here = last && pool.find((p) => p.id === last.id)?.group;
  const seen = new Map<string, number>();
  for (const a of asked) seen.set(a.goal, (seen.get(a.goal) ?? 0) + 1);
  const rank = (p: PoolItem) =>
    [p.group === here ? 0 : 1, seen.get(p.goal) ?? 0, mix(seed + p.id)] as const;
  return (
    free
      .filter((p) => p.level === want)
      .sort((a, b) => {
        const [x, y] = [rank(a), rank(b)];
        return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
      })[0] ?? null
  );
}

/**
 * A practice RIT estimate: a right answer counts as the top of its band and a wrong one as
 * the bottom, averaged once the first few questions have found the learner's level.
 */
export function ritEstimate(asked: Asked[]): number | null {
  if (asked.length === 0) return null;
  const counted = asked.length >= WARM_UP * 2 ? asked.slice(WARM_UP) : asked;
  const sum = counted.reduce((a, q) => a + bandOf(q.level).low + (q.right ? 9 : 0), 0);
  return Math.round(sum / counted.length);
}

/** Right answers by goal area, in the order given. */
export function goalTally(asked: Asked[], goals: readonly string[]) {
  return goals.map((goal) => {
    const mine = asked.filter((a) => a.goal === goal);
    return { goal, right: mine.filter((a) => a.right).length, total: mine.length };
  });
}
