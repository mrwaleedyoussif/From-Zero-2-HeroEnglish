import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentSitting } from "./attempts";
import { levelLabel } from "./levels";

/**
 * The level a learner starts at after the free placement test ("A1+"): the one they chose on
 * the result page, else the one the test suggested; null before any test. A test taken on this
 * device before signing in becomes theirs here. Cached per request.
 */
export const freePlacedLevel = cache(async (studentId: string): Promise<string | null> => {
  const db = createAdminClient();
  const latest = (columns: string) =>
    db
      .from("free_placement_attempts")
      .select(columns)
      .eq("user_id", studentId)
      .not("finished_at", "is", null)
      .order("finished_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ level: string | null; chosen_level?: string | null }>();
  const first = await latest("level, chosen_level");
  // Before the database has `chosen_level` (code deployed ahead of its migration).
  const data = first.error ? (await latest("level")).data : first.data;
  if (data?.chosen_level) return data.chosen_level;
  if (data?.level) return levelLabel(data.level);
  const here = await currentSitting().catch(() => null);
  if (!here?.finishedAt) return null;
  const { data: mine } = await db
    .from("free_placement_attempts")
    .update({ user_id: studentId })
    .eq("id", here.id)
    .is("user_id", null)
    .select("level")
    .maybeSingle();
  return mine?.level ? levelLabel(mine.level) : null;
});
