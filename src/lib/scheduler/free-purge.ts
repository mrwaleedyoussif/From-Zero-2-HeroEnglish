import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;
export const UNFINISHED_DAYS = 2;
export const ANONYMOUS_DAYS = 180;

/**
 * Free placement housekeeping (DB budget): a sitting nobody finished is useless once its cookie
 * has expired, and a visitor's result is kept for six months. Results of signed-in users stay.
 */
export async function purgeFreeSittings(admin: ReturnType<typeof createAdminClient>, now: Date) {
  const before = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
  await admin
    .from("free_placement_attempts")
    .delete()
    .is("finished_at", null)
    .lt("created_at", before(UNFINISHED_DAYS));
  await admin
    .from("free_placement_attempts")
    .delete()
    .is("user_id", null)
    .lt("finished_at", before(ANONYMOUS_DAYS));
}
