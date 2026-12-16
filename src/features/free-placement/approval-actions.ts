"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const approvalSchema = z.object({ user: z.guid(), open: z.boolean() });

/**
 * The Owner opens a learner's lessons after their placement test (at the level the test gave),
 * or closes them again. The database checks the permission again and writes the audit row.
 */
export async function setApproval(input: { user: string; open: boolean }): Promise<ActionResult> {
  return runAction(async () => {
    const { user, open } = approvalSchema.parse(input);
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "visibility:manage", platformTarget);
    const { error } = await (
      await createClient()
    ).rpc("set_learning_approval", { p_user: user, p_open: open });
    if (error) throw new ActionError("failed");
    revalidatePath("/", "layout");
    return undefined;
  });
}
