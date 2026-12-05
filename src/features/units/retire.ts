import "server-only";
import { check } from "@/lib/action-result";
import type { createClient } from "@/lib/supabase/server";

/**
 * A course that now comes as units made of lessons (the Pathway books) replaces the same
 * course's earlier units, which had no lessons. Those are archived, not deleted: learners no
 * longer see them, and the work they did on them is kept.
 */
export async function retireFlatUnits(
  db: Awaited<ReturnType<typeof createClient>>,
  strands: string[],
): Promise<number> {
  if (strands.length === 0) return 0;
  const { data } = check(
    await db
      .from("course_units")
      .update({ status: "archived" })
      .in("strand", strands)
      .eq("status", "active")
      .is("content->part_of", null)
      .select("id"),
  );
  const retired = data?.length ?? 0;
  if (retired > 0)
    await db.rpc("log_audit", {
      p_action: "content.archive",
      p_target_table: "course_units",
      p_details: { strands, units: retired, reason: "replaced by units with lessons" },
    });
  return retired;
}
