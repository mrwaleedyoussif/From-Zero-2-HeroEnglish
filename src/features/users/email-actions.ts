"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { getActor } from "@/lib/auth/session";
import { isStudentEmail } from "@/lib/auth/student-identity";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { assertSchoolEmail } from "./school-email-check";

const schema = z.object({ user_id: z.guid(), email: z.email().trim().toLowerCase() });

/**
 * A member of staff's sign-in email (e.g. moving Andalus staff to @as.edu.sa). Profiles' email is
 * frozen for signed-in callers, so after the checks the server writes it with the service role.
 */
export async function changeStaffEmail(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { user_id, email } = schema.parse(Object.fromEntries(form.entries()));
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "users:edit", { userId: user_id });
    const db = await createClient();
    const { data: profile } = await db
      .from("profiles")
      .select("kind, email, school_id")
      .eq("id", user_id)
      .maybeSingle();
    if (!profile) throw new ActionError("forbidden");
    const admin = createAdminClient();
    const { data: auth } = await admin.auth.admin.getUserById(user_id);
    if (profile.kind !== "staff" || isStudentEmail(auth.user?.email ?? "")) {
      throw new ActionError("staffOnly");
    }
    await assertSchoolEmail(db, profile.school_id, email);
    const { error } = await admin.auth.admin.updateUserById(user_id, {
      email,
      email_confirm: true,
    });
    if (error) throw new ActionError(error.code === "email_exists" ? "duplicate" : "failed");
    check(await admin.from("profiles").update({ email }).eq("id", user_id));
    await db.rpc("log_audit", {
      p_action: "user.email_changed",
      p_target_table: "profiles",
      p_target_id: user_id,
      p_school: profile.school_id ?? undefined,
      p_details: { from: profile.email, to: email },
    });
    revalidatePath("/[locale]/owner/users", "page");
    revalidatePath("/[locale]/owner/users/[id]", "page");
  });
}
