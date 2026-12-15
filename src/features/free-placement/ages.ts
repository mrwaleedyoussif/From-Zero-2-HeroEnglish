import type { Age } from "./levels.ts";
import type { PoolItem } from "./pick.ts";

/** Questions written for older learners fill the levels a younger group has none of. */
const OLDER: Record<Age, Age | null> = { Y: "T", T: "A", A: null };

/**
 * The questions for one age group: its own, and for each level and skill where it has none
 * (young learners stop at B1+, teens at C1), those of the next older group. Questions with no
 * age group (none in the current bank) suit everyone.
 */
export function forAge<T extends PoolItem & { age: Age | null }>(
  pool: readonly T[],
  age: Age,
): T[] {
  const out: T[] = pool.filter((i) => i.age === age || i.age === null);
  const have = new Set(out.map((i) => `${i.level}:${i.skill}`));
  for (let older = OLDER[age]; older; older = OLDER[older]) {
    const added = pool.filter((i) => i.age === older && !have.has(`${i.level}:${i.skill}`));
    out.push(...added);
    for (const i of added) have.add(`${i.level}:${i.skill}`);
  }
  return out;
}
