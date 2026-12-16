import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * One active school's names by its code (for the sign-in page's "your school" line). Read with
 * the service role on purpose (visitors are not signed in); any failure shows no line.
 */
export async function publicSchoolName(code: string) {
  try {
    const { data } = await createAdminClient()
      .from("schools")
      .select("name_en, name_ar")
      .eq("code", code)
      .eq("status", "active")
      .maybeSingle();
    return data;
  } catch {
    return null;
  }
}
