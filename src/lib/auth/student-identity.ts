import { randomInt } from "node:crypto";
import { z } from "zod";

/** Students sign in with school code + username + PIN; Supabase sees a synthetic email (SPEC §2). */
export const schoolCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,12}$/);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{1,31}$/);

/** 6 digits: Supabase's minimum password length is 6. */
export const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/);

/** A generated password (case matters) or an older 6-digit PIN. */
export const studentPasswordSchema = z
  .string()
  .trim()
  .regex(/^[\x21-\x7e]{6,64}$/);

/** No school code = an account with an app-made username (the newer style). */
export const studentLoginSchema = z.object({
  schoolCode: z.preprocess(
    (v) => (v == null || (typeof v === "string" && v.trim() === "") ? undefined : v),
    schoolCodeSchema.optional(),
  ),
  username: usernameSchema,
  pin: studentPasswordSchema,
});

/** Accounts with an app-made username share one domain; "id" is too short to be a school code. */
const APP_DOMAIN = "id.students.local";

export function studentEmail(schoolCode: string | undefined, username: string): string {
  if (!schoolCode) return `${usernameSchema.parse(username)}@${APP_DOMAIN}`;
  return `${usernameSchema.parse(username)}@${schoolCodeSchema.parse(schoolCode).toLowerCase()}.students.local`;
}

export function isStudentEmail(email: string): boolean {
  return email.endsWith(".students.local");
}

/** An account whose username the app made: it signs in with a password, not school code + PIN. */
export function isAppStudentEmail(email: string): boolean {
  return email.toLowerCase().endsWith(`@${APP_DOMAIN}`);
}

/** Two letters from the school code (or "st") and five digits: "as24517". */
export function generateUsername(schoolCode?: string): string {
  const letters = (schoolCode ?? "")
    .toLowerCase()
    .replace(/[^a-z]/g, "")
    .slice(0, 2);
  const prefix = letters.length === 2 ? letters : "st";
  return `${prefix}${randomInt(10_000, 100_000)}`;
}

// Look-alikes (O/0, I/l/1) are left out, so a password can be read off a card.
const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";

/** 8 characters with at least one capital, small letter, number and symbol: "Kp7#mQ2x". */
export function generatePassword(): string {
  const pick = (from: string) => from.charAt(randomInt(0, from.length));
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const chars = [pick(UPPER), pick(LOWER), pick(DIGITS), pick(SYMBOLS)];
  while (chars.length < 8) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const k = randomInt(0, i + 1);
    [chars[i], chars[k]] = [chars[k] ?? "", chars[i] ?? ""];
  }
  return chars.join("");
}

const weakPins = new Set(["000000", "111111", "123456", "654321", "123123", "121212"]);

/** Cryptographically random PIN, avoiding the most guessable ones. */
export function generatePin(): string {
  for (;;) {
    const pin = randomInt(0, 1_000_000).toString().padStart(6, "0");
    if (!weakPins.has(pin) && !/^(\d)\1{5}$/.test(pin)) return pin;
  }
}
