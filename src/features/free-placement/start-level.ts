import "server-only";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { startLabel } from "./levels";

export interface StartChoice {
  attempt: string;
  /** The level the test suggests ("B1+"). */
  suggested: string;
  /** The level the learner picked instead, if any. */
  chosen: string | null;
}

/**
 * For the learner who took this test (signed in, not viewing as someone else): the suggested
 * level and their choice. Anyone else holding the result link sees no choice.
 */
export async function startChoice(attempt: string): Promise<StartChoice | null> {
  const actor = await getActor();
  if (!actor || actor.viewAs) return null;
  const db = createAdminClient();
  const mine = (columns: string) =>
    db
      .from("free_placement_attempts")
      .select(columns)
      .eq("id", attempt)
      .eq("user_id", actor.real.id)
      .not("finished_at", "is", null)
      .maybeSingle<{ level: string | null; chosen_level?: string | null }>();
  const first = await mine("level, chosen_level");
  // Before the chosen_level migration: the level alone.
  const data = first.error ? (await mine("level")).data : first.data;
  if (!data?.level) return null;
  return { attempt, suggested: startLabel(data.level), chosen: data.chosen_level ?? null };
}
