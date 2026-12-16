import "server-only";
import { ActionError } from "@/lib/action-result";
import type { createClient } from "@/lib/supabase/server";
import { staffEmailFits } from "./school-email";

type Db = Awaited<ReturnType<typeof createClient>>;

/** Andalus staff must use their school address (see school-email.ts); others are free. */
export async function assertSchoolEmail(db: Db, schoolId: string | null, email: string | null) {
  if (!schoolId) return;
  const { data: school } = await db
    .from("schools")
    .select("code, name_en")
    .eq("id", schoolId)
    .maybeSingle();
  if (!staffEmailFits(school, email)) throw new ActionError("schoolEmail");
}
