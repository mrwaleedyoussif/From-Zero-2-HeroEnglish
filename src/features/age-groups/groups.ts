import { AGES, type Age, GROUP_TOP, levelLabel } from "@/features/free-placement/levels";
import { LEVELS, type Level } from "@/features/units/schema";

/** General English groups: young learners, teens, adults (the placement test's ages). */
export const GROUPS = AGES;
export type Group = Age;
export const isGroup = (v: unknown): v is Group => (GROUPS as readonly unknown[]).includes(v);

/** The highest course level a group is taught: B1, B2+, C2. Every group starts at Pre-A1. */
export const groupTop = (group: Group): Level => levelLabel(GROUP_TOP[group]) as Level;

/**
 * The group a school grade belongs to: KG to grade 6 young learners, 7 to 12 teens. Null when
 * the grade's code says neither ("4", "G7", "KG2" are understood).
 */
export function gradeGroup(code: string): Group | null {
  if (/^KG?\d?$/i.test(code)) return "Y";
  const n = Number(/^G?(\d{1,2})$/i.exec(code)?.[1] ?? 0);
  return n >= 1 && n <= 6 ? "Y" : n >= 7 && n <= 12 ? "T" : null;
}

/**
 * The highest course level a learner's General English lessons go to: their group's top, or
 * their placement level when that is higher (set to a lower group by hand, say).
 */
export function lessonsTop(group: Group, placed: Level | null): Level {
  const top = groupTop(group);
  return placed && LEVELS.indexOf(placed) > LEVELS.indexOf(top) ? placed : top;
}
