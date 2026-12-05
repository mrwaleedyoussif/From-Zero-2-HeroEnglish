import { GUESS } from "./levels.ts";

/** One marked answer: how hard the question was and whether it was answered right. */
export interface Mark {
  b: number;
  right: boolean;
}
export interface Estimate {
  theta: number;
  se: number;
}

const GRID: readonly number[] = Array.from({ length: 141 }, (_, i) => (i - 70) / 10);

/**
 * The taker's ability from every answer so far (expected a posteriori on a grid from −7 to 7,
 * with a wide normal prior so the answers decide). Right answers pull it up, wrong answers
 * and "I don't know" pull it down; a lucky guess counts for little because a guess is right
 * one time in four whatever the ability.
 */
export function estimate(marks: readonly Mark[], prior = { mean: 0, sd: 2.5 }): Estimate {
  const points = GRID.map((theta) => {
    const z = (theta - prior.mean) / prior.sd;
    let lp = -0.5 * z * z;
    for (const m of marks) {
      const knows = 1 / (1 + Math.exp(-(theta - m.b)));
      lp += Math.log(m.right ? GUESS + (1 - GUESS) * knows : 1 - knows);
    }
    return { theta, lp };
  });
  const max = Math.max(...points.map((p) => p.lp));
  let total = 0;
  let mean = 0;
  for (const p of points) {
    const w = Math.exp(p.lp - max);
    total += w;
    mean += p.theta * w;
  }
  mean /= total;
  let variance = 0;
  for (const p of points) variance += (p.theta - mean) ** 2 * Math.exp(p.lp - max);
  return { theta: mean, se: Math.sqrt(variance / total) };
}
