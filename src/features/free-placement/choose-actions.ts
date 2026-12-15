"use server";

import { z } from "zod";
import { LEVELS } from "@/features/units/schema";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { canSomewhere } from "@/lib/auth/can";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { levelLabel } from "./levels";

const chooseSchema = z.object({
  attempt: z.uuid(),
  /** Empty = the level the test suggested. */
  level: z.enum(LEVELS).nullable(),
});

/**
 * The learner starts at the suggested level, or picks another one. Only the owner of a finished
 * test may choose, never while viewing the app as someone else; the choice is audited.
 */
export async function chooseStartLevel(input: {
  attempt: string;
  level: string | null;
}): Promise<ActionResult<{ level: string }>> {
  return runAction(async () => {
    const { attempt, level } = chooseSchema.parse(input);
    const actor = await getActor();
    if (!actor || actor.viewAs) throw new ActionError("signedOut");
    if (!(await canSomewhere(actor, "placement:take"))) throw new ActionError("forbidden");
    const admin = createAdminClient();
    const { data: row } = await admin
      .from("free_placement_attempts")
      .select("level")
      .eq("id", attempt)
      .eq("user_id", actor.real.id)
      .not("finished_at", "is", null)
      .maybeSingle();
    if (!row?.level) throw new ActionError("forbidden");
    const suggested = levelLabel(row.level);
    const chosen = level && level !== suggested ? level : null;
    const { error } = await admin
      .from("free_placement_attempts")
      .update({ chosen_level: chosen })
      .eq("id", attempt);
    if (error) throw new ActionError("failed");
    await (
      await createClient()
    ).rpc("log_audit", {
      p_action: "placement.start_level",
      p_target_table: "free_placement_attempts",
      p_target_id: attempt,
      p_school: actor.real.school_id ?? undefined,
      p_details: { suggested, chosen },
    });
    return { level: chosen ?? suggested };
  });
}
