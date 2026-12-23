/** The choices of the "move to" menu: a class, no class, or one teacher (without a class). */
export const NO_CLASS = "none";
export const TEACHER = "teacher:";

export type Place = { class: string } | { teacher: string } | "none";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Read a menu choice; null when nothing (or nonsense) was chosen. */
export function readPlace(value: unknown): Place | null {
  if (typeof value !== "string") return null;
  if (value === NO_CLASS) return "none";
  if (UUID.test(value)) return { class: value };
  const teacher = value.startsWith(TEACHER) ? value.slice(TEACHER.length) : "";
  return UUID.test(teacher) ? { teacher } : null;
}
