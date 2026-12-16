import "server-only";
import { cache } from "react";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isVisible } from "@/lib/visibility/server";

/**
 * Whether this learner waits for the Owner before any lesson opens: they are a learner (may take
 * the placement test, may not see all content), the Owner keeps the rule on
 * (feature.placementApproval) and has not approved them yet. Never for staff, nor while someone
 * views the app as a learner. Per request.
 */
export const awaitsApproval = cache(async (actor: Actor): Promise<boolean> => {
  if (actor.viewAs) return false;
  if (!(await isVisible(actor, "feature.placementApproval"))) return false;
  if (!(await canSomewhere(actor, "placement:take"))) return false;
  if (await canSomewhere(actor, "content:view")) return false;
  return !(await isApproved(actor.real.id));
});

/** Whether the Owner opened the lessons for this person. */
export const isApproved = cache(async (userId: string): Promise<boolean> => {
  const { data, error } = await createAdminClient()
    .from("learning_approvals")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  // Before the database has the table (code deployed ahead of its migration): nobody waits.
  if (error) return true;
  return !!data;
});
