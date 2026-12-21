import "server-only";
import { ActionError, check } from "@/lib/action-result";
import { pinPassword } from "@/lib/auth/pin-password";
import { generatePassword, studentEmail } from "@/lib/auth/student-identity";
import { pickUsername } from "./pick-username";
import { createAdminClient } from "@/lib/supabase/admin";

export interface NewLogin {
  username: string;
  /** Shown once; Supabase keeps only a keyed hash of it. */
  password: string;
  /** The account's new sign-in address (never an inbox). */
  email: string;
}

/**
 * Moves an account from email sign-in to an app-made username + password. The profile keeps
 * its email as a contact address only. Uses the service role: callers check rights first.
 */
export async function switchToUsername(userId: string, schoolCode?: string): Promise<NewLogin> {
  const admin = createAdminClient();
  const password = generatePassword();
  const { data: profile } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", userId)
    .maybeSingle();
  for (let tries = 0; ; tries++) {
    const username = await pickUsername(profile?.full_name, schoolCode, tries);
    const email = studentEmail(undefined, username);
    const { error } = await admin.auth.admin.updateUserById(userId, {
      email,
      email_confirm: true,
      password: pinPassword(email, password),
    });
    if (!error) {
      check(await admin.from("profiles").update({ username }).eq("id", userId));
      return { username, password, email };
    }
    if (tries >= 8 || error.code !== "email_exists") throw new ActionError("failed");
  }
}
