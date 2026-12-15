import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { forAge } from "./ages";
import { type Age, LEVELS, type Skill } from "./levels";
import type { PoolItem } from "./pick";
import type { ItemContent, SetContent } from "./schema";

const KEEP_MS = 10 * 60_000;
type Row = PoolItem & { pool: string; age: Age | null };
let kept: { at: number; rows: Promise<Row[]> } | null = null;

async function read(): Promise<Row[]> {
  const db = createAdminClient();
  // One request per level: the API returns at most 1000 rows at a time.
  const pages = await Promise.all(
    LEVELS.map((level) =>
      db
        .from("placement_bank_items")
        .select("id, skill, subskill, topic, est_p, pool, set_id, age")
        .eq("level", level)
        .eq("status", "active")
        .eq("needs_audio", false),
    ),
  );
  return pages.flatMap(({ data, error }, level) => {
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({
      id: r.id,
      level,
      skill: r.skill as Skill,
      sub: r.subskill,
      topic: r.topic,
      p: Number(r.est_p),
      set: r.set_id,
      pool: r.pool,
      age: r.age as Age | null,
    }));
  });
}

/**
 * The questions the public test may draw from for one age group, without wording or keys, kept
 * in memory for ten minutes. The printed level tests stay out unless the Owner allows them.
 */
export async function bankPool(levelTests: boolean, age: Age = "A"): Promise<PoolItem[]> {
  if (!kept || Date.now() - kept.at > KEEP_MS) {
    kept = { at: Date.now(), rows: read() };
    kept.rows.catch(() => (kept = null));
  }
  const rows = await kept.rows;
  return forAge(levelTests ? rows : rows.filter((r) => r.pool !== "level_test"), age);
}

/** Forget the kept list (after the Owner loads the bank). */
export const forgetPool = () => void (kept = null);

export interface FreeSettings {
  open: boolean;
  levelTests: boolean;
  /** False until the database has the tables (code deployed ahead of its migration). */
  ready: boolean;
}

export async function freeSettings(): Promise<FreeSettings> {
  const { data, error } = await createAdminClient()
    .from("free_placement_settings")
    .select("open, level_tests")
    .maybeSingle();
  if (error || !data) return { open: false, levelTests: false, ready: false };
  return { open: data.open, levelTests: data.level_tests, ready: true };
}

/** Wording and keys of some questions. Server only: never send a whole one to the browser. */
export async function itemContents(ids: readonly string[]): Promise<Map<string, ItemContent>> {
  const out = new Map<string, ItemContent>();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await createAdminClient()
      .from("placement_bank_items")
      .select("id, content")
      .in("id", ids.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.set(r.id, r.content as unknown as ItemContent);
  }
  return out;
}

export async function setContent(
  id: string,
): Promise<(SetContent & { kind: string; level: string }) | null> {
  const { data } = await createAdminClient()
    .from("placement_bank_sets")
    .select("kind, level, content")
    .eq("id", id)
    .maybeSingle();
  return data
    ? { ...(data.content as unknown as SetContent), kind: data.kind, level: data.level }
    : null;
}
