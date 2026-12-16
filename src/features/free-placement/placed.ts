import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentSitting } from "./attempts";
import { levelLabel } from "./levels";

export interface FreePlaced {
  /** "A1+": the level chosen on the result page, else the one the test suggested. */
  level: string;
  /** When the test was finished. */
  at: string;
}

/**
 * The level a learner starts at after their latest free placement test; null before any test.
 * A test taken on this device before signing in becomes theirs here. Cached per request.
 */
export const freePlacedLevel = cache(
  async (studentId: string): Promise<string | null> => (await freePlaced(studentId))?.level ?? null,
);

export const freePlaced = cache(async (studentId: string): Promise<FreePlaced | null> => {
  const db = createAdminClient();
  const latest = (columns: string) =>
    db
      .from("free_placement_attempts")
      .select(columns)
      .eq("user_id", studentId)
      .not("finished_at", "is", null)
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ level: string | null; chosen_level?: string | null; finished_at: string }>();
  const first = await latest("level, chosen_level, finished_at");
  // Before the database has `chosen_level` (code deployed ahead of its migration).
  const data = first.error ? (await latest("level, finished_at")).data : first.data;
  if (data?.chosen_level) return { level: data.chosen_level, at: data.finished_at };
  if (data?.level) return { level: levelLabel(data.level), at: data.finished_at };
  const here = await currentSitting().catch(() => null);
  if (!here?.finishedAt) return null;
  const { data: mine } = await db
    .from("free_placement_attempts")
    .update({ user_id: studentId })
    .eq("id", here.id)
    .is("user_id", null)
    .select("level, finished_at")
    .maybeSingle();
  return mine?.level && mine.finished_at
    ? { level: levelLabel(mine.level), at: mine.finished_at }
    : null;
});
