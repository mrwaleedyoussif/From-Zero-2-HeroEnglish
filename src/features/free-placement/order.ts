import type { Rng } from "../placement/engine/rng.ts";

const PLACES = 4;

/**
 * Where the right answer goes for the next question, so that keys form no pattern a taker
 * could use: every place (A–D) is used about equally, never three times running, with no
 * A-B-A-B alternation and no A-B-C-D staircase. `history` is the places used so far.
 */
export function nextPlace(history: readonly number[], rng: Rng): number {
  const counts = Array.from({ length: PLACES }, (_, p) => history.filter((h) => h === p).length);
  const least = Math.min(...counts);
  const [a, b, c] = [history.at(-1), history.at(-2), history.at(-3)];
  const banned = new Set<number>();
  if (a !== undefined && a === b) banned.add(a); // three in a row
  if (a !== undefined && b !== undefined && c !== undefined) {
    if (a === c && a !== b) banned.add(b); // x y x → y
    if (a - b === b - c && Math.abs(a - b) === 1) banned.add(a + (a - b)); // 0 1 2 → 3
  }
  const open = counts.map((_, p) => p).filter((p) => !banned.has(p));
  const fair = open.filter((p) => (counts[p] ?? 0) <= least + 1);
  const from = fair.length > 0 ? fair : open;
  // The least used places are twice as likely, so the shares even out without a rhythm.
  const weights = from.map((p) => ((counts[p] ?? 0) === least ? 2 : 1));
  let roll = rng() * weights.reduce((s, w) => s + w, 0);
  for (const [i, p] of from.entries()) {
    roll -= weights[i] ?? 0;
    if (roll < 0) return p;
  }
  return from.at(-1) ?? 0;
}

/** The options in the order to show them: the right one at `place`, the others shuffled. */
export function arrange(
  options: readonly string[],
  answer: string,
  place: number,
  rng: Rng,
): string[] {
  const others = options.filter((o) => o !== answer);
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [others[i], others[j]] = [others[j] as string, others[i] as string];
  }
  others.splice(Math.min(place, others.length), 0, answer);
  return others;
}
