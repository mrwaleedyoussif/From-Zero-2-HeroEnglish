"use server";

import { revalidatePath } from "next/cache";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { userIdSchema } from "./schema";
import { switchToUsername } from "./switch-login";

/** Owner → Users: someone who signed in by Gmail etc. gets a username + strong password. */
export async function switchLogin(
  _p: unknown,
  form: FormData,
): Promise<ActionResult<{ username: string; pin: string }>> {
  return runAction(async () => {
    const { user_id } = userIdSchema.parse(Object.fromEntries(form.entries()));
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    if (user_id === actor.real.id) throw new ActionError("notYourself");
    await assertCanWrite(actor, "users:edit", { userId: user_id });
    const db = await createClient();
    const { data: profile } = await db
      .from("profiles")
      .select("school_id, schools(code)")
      .eq("id", user_id)
      .maybeSingle();
    if (!profile) throw new ActionError("forbidden");
    const login = await switchToUsername(user_id, profile.schools?.code);
    await db.rpc("log_audit", {
      p_action: "user.switched_to_username",
      p_target_table: "profiles",
      p_target_id: user_id,
      p_school: profile.school_id ?? undefined,
      p_details: { username: login.username },
    });
    revalidatePath("/[locale]/owner/users", "page");
    return { username: login.username, pin: login.password };
  });
}
