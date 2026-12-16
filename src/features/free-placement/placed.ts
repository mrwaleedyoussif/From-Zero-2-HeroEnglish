import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentSitting } from "./attempts";
import { levelLabel, startLabel } from "./levels";

export interface FreePlaced {
  /** The sitting's id (for the link to its result). */
  id: string;
  /** "A1+": the level the test placed the learner at (their current level). */
  level: string;
  /** The course level they start studying at ("A1" for Pre-A1). */
  start: string;
  /** When the test was finished. */
  at: string;
}

const placed = (id: string, level: string, at: string): FreePlaced => ({
  id,
  level: levelLabel(level),
  start: startLabel(level),
  at,
});

/**
 * The level a learner is at after their latest free placement test (the test's result, not any
 * level chosen by hand); null before any test. A test taken on this device before signing in
 * becomes theirs here. Cached per request.
 */
export const freePlaced = cache(async (studentId: string): Promise<FreePlaced | null> => {
  const db = createAdminClient();
  const { data } = await db
    .from("free_placement_attempts")
    .select("id, level, finished_at")
    .eq("user_id", studentId)
    .not("finished_at", "is", null)
    .not("level", "is", null)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data?.level && data.finished_at) return placed(data.id, data.level, data.finished_at);
  const here = await currentSitting().catch(() => null);
  if (!here?.finishedAt) return null;
  const { data: mine } = await db
    .from("free_placement_attempts")
    .update({ user_id: studentId })
    .eq("id", here.id)
    .is("user_id", null)
    .select("id, level, finished_at")
    .maybeSingle();
  return mine?.level && mine.finished_at ? placed(mine.id, mine.level, mine.finished_at) : null;
});

/** The age (years) this learner gave in their last test, to fill in the next one. */
export async function lastAge(userId: string): Promise<number | null> {
  const { data, error } = await createAdminClient()
    .from("free_placement_attempts")
    .select("age_years")
    .eq("user_id", userId)
    .not("age_years", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return error ? null : (data?.age_years ?? null);
}
