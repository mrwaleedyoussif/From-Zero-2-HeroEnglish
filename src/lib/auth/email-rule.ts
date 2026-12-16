import "server-only";
import { cache } from "react";
import { staffEmailFits, staffDomainFor } from "@/features/users/school-email";
import { createAdminClient } from "@/lib/supabase/admin";
import { isStudentEmail } from "./student-identity";

/** The Owner's switch (Visibility Studio): hiding it for the whole plan turns the rule off. */
export const EMAIL_RULE_KEY = "feature.emailRule";

/**
 * Who may sign in with an email (link, code, Google or an email + password): the Owner, and
 * Andalus International staff with their school address (@as.edu.sa). Everyone else signs in
 * with a username and password made by the app. Read with the service role, so it also works
 * before a session exists (sign-in emails, the sign-in callback). Cached per request.
 */
export const emailSignInAllowed = cache(
  async (userId: string, email: string | null | undefined): Promise<boolean> => {
    if (!email || isStudentEmail(email)) return true; // username accounts: not an email sign-in
    const admin = createAdminClient();
    const [off, owner, profile] = await Promise.all([
      admin
        .from("visibility_rules")
        .select("id")
        .eq("target_key", EMAIL_RULE_KEY)
        .eq("subject_type", "plan")
        .eq("effect", "hide")
        .limit(1),
      admin
        .from("user_roles")
        .select("user_id, roles!inner(key)")
        .eq("user_id", userId)
        .eq("roles.key", "owner")
        .limit(1),
      admin.from("profiles").select("kind, schools(code, name_en)").eq("id", userId).maybeSingle(),
    ]);
    if (off.data?.length || owner.data?.length) return true;
    const school = profile.data?.schools ?? null;
    return (
      profile.data?.kind === "staff" && !!staffDomainFor(school) && staffEmailFits(school, email)
    );
  },
);
