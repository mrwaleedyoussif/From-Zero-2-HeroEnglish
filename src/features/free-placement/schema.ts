import { z } from "zod";
import {
  AGES,
  LENGTH_STEP,
  LEVELS,
  MAX_AGE,
  MAX_LENGTH,
  MIN_AGE,
  MIN_LENGTH,
  MCQ_SKILLS,
  type Skill,
} from "./levels";

const oid = z.string().regex(/^o[1-4]$/);

/** One question of the bank, as kept in content/placement/<LEVEL>.json. */
export const bankItemSchema = z.object({
  id: z.string().regex(/^PB-(GR|VO|RE|LI)-[A-Z0-9]+-[YTA]-\d{4}$/),
  skill: z.enum(MCQ_SKILLS),
  subskill: z.string().min(1),
  can_do: z.string().min(1),
  type: z.string().min(1),
  band: z.enum(["entry", "core", "stretch"]),
  p: z.number().gt(0).lt(1),
  pool: z.enum(["practice", "placement", "level_test"]),
  topic: z.string(),
  age: z.enum(AGES),
  stem: z.string().min(1),
  options: z.array(z.object({ oid, text: z.string().min(1) })).length(4),
  answer: oid,
  why: z.string(),
  why_ar: z.string(),
  set: z.string().optional(),
  audio: z.string().optional(),
  notes: z.record(oid, z.string()).optional(),
});
export type BankItem = z.infer<typeof bankItemSchema>;
/** What is stored in `placement_bank_items.content` (the rest has its own columns). */
export type ItemContent = Pick<
  BankItem,
  "can_do" | "type" | "stem" | "options" | "answer" | "why" | "why_ar" | "notes" | "audio"
>;

/** A reading passage or a listening script shared by several questions. */
export const bankSetSchema = z.object({
  id: z.string().regex(/^PB-(RET|LIT)-[A-Z0-9]+-[YTA]-\d{3}$/),
  level: z.enum(LEVELS),
  kind: z.enum(["passage", "script"]),
  title: z.string().optional(),
  genre: z.string(),
  topic: z.string(),
  text: z.string().min(1),
  plays: z.number().int().min(1).max(3).optional(),
  wpm: z.number().optional(),
  speakers: z.array(z.object({ tag: z.string(), name: z.string(), voice: z.string() })).optional(),
});
export type BankSet = z.infer<typeof bankSetSchema>;
export type SetContent = Omit<BankSet, "id" | "level" | "kind">;

export const bankFileSchema = z.object({
  level: z.enum(LEVELS),
  items: z.array(z.unknown()),
  sets: z.array(z.unknown()),
});

/** What the taker chooses before starting. */
export const startSchema = z.object({
  length: z
    .number()
    .int()
    .min(MIN_LENGTH)
    .max(MAX_LENGTH)
    .refine((n) => n % LENGTH_STEP === 0),
  listening: z.boolean().default(true),
  years: z.number().int().min(MIN_AGE).max(MAX_AGE),
});

/** A question as the browser gets it: no key, options already in their order. */
export interface PublicQuestion {
  n: number;
  total: number;
  /** Seconds left on the clock, as the server counts them. */
  left: number;
  skill: Skill;
  /** The question's level as shown ("B1+"). */
  level: string;
  stem: string;
  options: { oid: string; text: string }[];
  /** Second question on the same text: the text stays, only the question changes. */
  part: 0 | 1 | 2;
  passage?: { title?: string; text: string };
  audio?: { key: string; lines: { who: number; text: string }[]; plays: number; level: string };
}
