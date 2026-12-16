"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { GROUPS } from "./groups";

const groupSchema = z.object({
  user: z.guid(),
  /** Empty: follow the age given in the placement test again. */
  group: z.union([z.enum(GROUPS), z.literal("")]),
});

/**
 * Owner, on a person's page: their General English group by hand (young learners, teens,
 * adults), or back to following their age. The database checks the right again and audits it.
 */
export async function saveLearnerGroup(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { user, group } = groupSchema.parse({
      user: form.get("user"),
      group: form.get("group") ?? "",
    });
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "visibility:manage", platformTarget);
    const { error } = await (
      await createClient()
    ).rpc("set_learner_group", { p_user: user, p_group: group });
    if (error) throw new ActionError("failed");
    revalidatePath("/", "layout");
    return undefined;
  }).then((r) => (r.ok ? { ok: true, message: "saved" } : r));
}
