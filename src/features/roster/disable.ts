import "server-only";
import { check } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Close an account: the person can no longer sign in and sees no data. Their record is kept,
 * and the Owner can open the account again from the user's page. The caller has already
 * checked `users:disable` for this user (row security checks it again).
 */
export async function closeAccount(userId: string): Promise<void> {
  const db = await createClient();
  const { data } = check(
    await db
      .from("profiles")
      .update({ status: "disabled" })
      .eq("id", userId)
      .select("school_id")
      .single(),
  );
  await createAdminClient().auth.admin.updateUserById(userId, { ban_duration: "876000h" });
  await db.rpc("log_audit", {
    p_action: "user.disable",
    p_target_table: "profiles",
    p_target_id: userId,
    p_school: data?.school_id ?? undefined,
  });
}
