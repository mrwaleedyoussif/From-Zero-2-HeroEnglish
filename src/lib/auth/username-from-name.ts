import { randomInt } from "node:crypto";

/**
 * The name part of a username, from the English letters of a full name only: first name, a
 * dot and the first letter of the last name ("Sara Khalid" → "sara.k"). Arabic letters are
 * never turned into a username, so a name with no English letters gives undefined.
 */
export function nameBase(fullName: string | undefined): string | undefined {
  const parts = (fullName ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  // "Abdul Rahman Ali" → "abdulrahman.a": a joined first name reads better than "abdul.a".
  if (parts.length > 2 && /^(abd|abdul|abdel|abu)$/.test(parts[0] ?? "")) {
    parts.splice(0, 2, `${parts[0]}${parts[1]}`);
  }
  const first = (parts[0] ?? "").slice(0, 16);
  if (first.length < 2) return undefined;
  const last = parts.length > 1 ? parts.at(-1) : undefined;
  return last ? `${first}.${last[0]}` : first;
}

/**
 * A username tied to the person's name. The first try is the plain name ("sara.k"); when that
 * is taken, later tries add three digits ("sara.k482"). No English name → the code-style
 * username ("as24517").
 */
export function usernameFromName(
  fullName: string | undefined,
  attempt: number,
  fallback: () => string,
): string {
  const base = nameBase(fullName);
  if (!base) return fallback();
  return attempt === 0 ? base : `${base}${randomInt(100, 1000)}`;
}
