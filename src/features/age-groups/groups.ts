import { AGES, type Age, GROUP_TOP, levelLabel } from "@/features/free-placement/levels";
import { LEVELS, type Level } from "@/features/units/schema";

/** General English groups: young learners, teens, adults (the placement test's ages). */
export const GROUPS = AGES;
export type Group = Age;
export const isGroup = (v: unknown): v is Group => (GROUPS as readonly unknown[]).includes(v);

/** The highest course level a group is taught: A2+, B2, C2. Every group starts at Pre-A1. */
export const groupTop = (group: Group): Level => levelLabel(GROUP_TOP[group]) as Level;

/**
 * The highest course level a learner's General English lessons go to: their group's top, or
 * their placement level when that is higher (a young learner placed at B1 after the B1 questions).
 */
export function lessonsTop(group: Group, placed: Level | null): Level {
  const top = groupTop(group);
  return placed && LEVELS.indexOf(placed) > LEVELS.indexOf(top) ? placed : top;
}
