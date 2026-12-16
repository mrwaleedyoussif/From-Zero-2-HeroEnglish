import "server-only";
import { cookies } from "next/headers";
import { stepRng } from "@/features/placement/engine/rng";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/db";
import { type Age, LEVELS, levelLabel, timeAllowed, topLevelFor } from "./levels";
import { arrange, nextPlace } from "./order";
import type { PoolItem } from "./pick";
import { itemContents, setContent } from "./pool";
import type { Summary } from "./result";
import type { PublicQuestion } from "./schema";
import { type AskedItem, chooseNext, type Queued } from "./sitting";

/** The sitting under way on this device (id and a secret), and the device itself. */
export const SITTING_COOKIE = "fp_sitting";
export const DEVICE_COOKIE = "fp_device";

export interface Sitting {
  id: string;
  device: string;
  length: number;
  listening: boolean;
  /** Whose questions: young learners, teens or adults. */
  age: Age;
  /** The highest level asked and placed at (index), from the taker's age. */
  top: number;
  seed: number;
  step: number;
  items: AskedItem[];
  queue: Queued[];
  avoid: string[];
  startedAt: string;
  finishedAt: string | null;
  result: Summary | null;
}

const COLUMNS =
  "id, secret, device, length, listening, age, age_years, seed, step, items, queue, avoid, created_at, finished_at, result";

/**
 * Sittings from before the 4,000-item bank count levels from A1 (0) without Pre-A1: move them
 * one up so they read right on today's scale. Their questions have ids not starting "PB-".
 */
const lift = <T extends { id: string; level: number }>(list: T[]) =>
  list.map((i) => (i.id.startsWith("PB-") ? i : { ...i, level: i.level + 1 }));

function upgrade(result: Summary | null): Summary | null {
  if (!result || result.scale === 11) return result;
  const up = (l: number) => l + 1;
  return {
    ...result,
    scale: 11,
    level: up(result.level),
    skills: result.skills.map((s) => ({ ...s, level: up(s.level) })),
  };
}

function toSitting(row: Record<string, unknown>): Sitting {
  return {
    id: row.id as string,
    device: row.device as string,
    length: row.length as number,
    listening: row.listening as boolean,
    age: (row.age as Age | null) ?? "A",
    top: topLevelFor(row.age_years as number | null),
    seed: row.seed as number,
    step: row.step as number,
    items: lift(row.items as AskedItem[]),
    queue: lift(row.queue as Queued[]),
    avoid: row.avoid as string[],
    startedAt: row.created_at as string,
    finishedAt: row.finished_at as string | null,
    result: upgrade(row.result as Summary | null),
  };
}

/** Seconds left on the clock, which starts with the test and never stops (negative = over). */
export const secondsLeft = (s: Pick<Sitting, "startedAt" | "length">, now = Date.now()) =>
  Math.ceil((Date.parse(s.startedAt) + timeAllowed(s.length) * 1000 - now) / 1000);

/** The sitting this browser holds the secret of, if any. */
export async function currentSitting(): Promise<Sitting | null> {
  const [id, secret] = ((await cookies()).get(SITTING_COOKIE)?.value ?? "").split(".");
  if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient()
    .from("free_placement_attempts")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return data && data.secret === secret ? toSitting(data) : null;
}

/** A finished sitting by its id (the link to a result works for whoever holds it). */
export async function finishedSitting(id: string): Promise<Sitting | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient()
    .from("free_placement_attempts")
    .select(COLUMNS)
    .eq("id", id)
    .not("finished_at", "is", null)
    .maybeSingle();
  return data ? toSitting(data) : null;
}

/** The next question(s), with the options put in their order and the key kept beside them. */
export async function fillQueue(
  s: Pick<Sitting, "length" | "seed" | "listening" | "items" | "avoid" | "age" | "top">,
  pool: readonly PoolItem[],
): Promise<Queued[]> {
  const next = chooseNext(pool, { ...s, asked: s.items, avoid: new Set(s.avoid) });
  const contents = await itemContents(next.map((n) => n.id));
  const places = s.items.map((a) => a.place);
  return next.flatMap((item, i) => {
    const content = contents.get(item.id);
    if (!content) return [];
    const rng = stepRng(s.seed ^ 0x5bd1e995, s.items.length + i);
    const place = nextPlace(places, rng);
    places.push(place);
    const order = arrange(
      content.options.map((o) => o.oid),
      content.answer,
      place,
      rng,
    );
    return [{ ...item, order, place, answer: content.answer }];
  });
}

const speakerLine = /^\[(S\d+)\]\s*(.*)$/;

/** The question on screen, ready for the browser: wording and options, never the key. */
export async function publicQuestion(s: Sitting): Promise<PublicQuestion | null> {
  const now = s.queue[0];
  if (!now) return null;
  const content = (await itemContents([now.id])).get(now.id);
  if (!content) return null;
  const text = new Map(content.options.map((o) => [o.oid, o.text]));
  const question: PublicQuestion = {
    n: s.items.length + 1,
    total: s.length,
    left: Math.max(0, secondsLeft(s)),
    skill: now.skill,
    level: levelLabel(LEVELS[now.level] ?? "A1"),
    stem: content.stem,
    options: now.order.map((oid) => ({ oid, text: text.get(oid) ?? "" })),
    part: s.queue.length > 1 ? 1 : now.set && s.items.at(-1)?.set === now.set ? 2 : 0,
  };
  const set = now.set ? await setContent(now.set) : null;
  if (set?.kind === "passage") question.passage = { title: set.title, text: set.text };
  if (set?.kind === "script") {
    const tags = (set.speakers ?? []).map((sp) => sp.tag);
    const lines = set.text.split("\n").flatMap((line) => {
      const m = speakerLine.exec(line.trim());
      const said = (m?.[2] ?? line).trim();
      return said ? [{ who: Math.max(0, tags.indexOf(m?.[1] ?? "")), text: said }] : [];
    });
    question.audio = { key: now.set ?? now.id, lines, plays: set.plays ?? 2, level: set.level };
  }
  return question;
}

export const asJson = (value: unknown) => value as NonNullable<Json>;
