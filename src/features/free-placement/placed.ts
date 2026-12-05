import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentSitting } from "./attempts";
import { levelLabel } from "./levels";

/**
 * The level a learner reached in the free placement test ("A1+"), or null before any. A test
 * taken on this device before signing in (while waiting for approval) becomes theirs here.
 */
export async function freePlacedLevel(studentId: string): Promise<string | null> {
  const db = createAdminClient();
  const { data } = await db
    .from("free_placement_attempts")
    .select("level")
    .eq("user_id", studentId)
    .not("finished_at", "is", null)
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle();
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
}
