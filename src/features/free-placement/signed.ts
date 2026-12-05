import "server-only";
import { createClient } from "@/lib/supabase/server";

/**
 * The free test is for people who have signed up. Someone still waiting for approval counts:
 * they hold a session, although they are not yet let into the courses.
 */
export async function signedUp(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return !!data.user;
}
