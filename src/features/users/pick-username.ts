import "server-only";
import { generateUsername } from "@/lib/auth/student-identity";
import { usernameFromName } from "@/lib/auth/username-from-name";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A free username tied to the person's English name ("sara.k", then "sara.k482"), or the
 * code-style one when the name has no English letters. Checked against existing profiles
 * first, because the sign-in service does not always say clearly that an address is taken.
 */
export async function pickUsername(
  fullName: string | undefined,
  schoolCode: string | undefined,
  attempt: number,
): Promise<string> {
  const admin = createAdminClient();
  for (let i = attempt; ; i++) {
    const username = usernameFromName(fullName, i, () => generateUsername(schoolCode));
    const { data } = await admin.from("profiles").select("id").eq("username", username).limit(1);
    if (!data?.length || i >= attempt + 12) return username;
  }
}
