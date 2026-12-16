"use server";

import { switchToUsername } from "@/features/users/switch-login";
import { redirect } from "@/i18n/navigation";
import { pinPassword } from "@/lib/auth/pin-password";
import { isStudentEmail } from "@/lib/auth/student-identity";
import { serverEnv } from "@/lib/env";
import { getMailer } from "@/lib/mail";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isVisibleTo } from "@/lib/visibility/server";
import { requestEmail } from "./code-email";
import { generalSchoolId, learnersOpen, randomUsername, signupsToday } from "./general";
import { welcomeSchema } from "./schema";
import type { WelcomeState } from "./welcome-state";
import { trialEnd } from "./trial";

/**
 * First visit after the code: create the learner in the general learners group, with the
 * student role and their consent. The Owner decides who gets in: a valid invitation code opens
 * the account at once; without one it stays switched off until the Owner approves the request
 * (or, with the free-trial switch on, it is open for the trial days first).
 */
export async function completeProfile(_p: WelcomeState, form: FormData): Promise<WelcomeState> {
  const input = welcomeSchema.safeParse(Object.fromEntries(form.entries()));
  if (!input.success)
    return { error: input.error.issues.some((i) => i.path[0] === "invite") ? "invite" : "welcome" };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user?.email || isStudentEmail(user.email)) return { error: "signedOut" };
  if (!learnersOpen()) return { error: "closed" };

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("profiles")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();
  let open = existing?.status === "active";
  if (!existing) {
    if ((await signupsToday(admin)) >= serverEnv().GENERAL_DAILY_SIGNUPS) return { error: "full" };
    const [schoolId, { data: role }] = await Promise.all([
      generalSchoolId(admin),
      admin.from("roles").select("id").eq("key", "student").eq("status", "active").maybeSingle(),
    ]);
    if (!role) return { error: "failed" };
    let inviteId: string | null = null;
    if (input.data.invite) {
      const { data } = await admin.rpc("redeem_learner_invite", { p_code: input.data.invite });
      if (!data) return { error: "invite" };
      inviteId = data;
    }
    open = !!inviteId;
    const now = new Date().toISOString();
    const made = await admin.from("profiles").insert({
      id: user.id,
      school_id: schoolId,
      kind: "student",
      username: randomUsername(),
      full_name: input.data.full_name,
      email: user.email,
      locale: input.data.locale,
      consent: true,
      consent_at: now,
      status: open ? "active" : "disabled",
    });
    const granted = made.error
      ? made
      : await admin
          .from("user_roles")
          .insert({ user_id: user.id, role_id: role.id, scope_type: "self", scope_id: null });
    // Open sign-up (the Owner's switch, on unless turned off): in at once, no approval needed.
    if (!granted.error && !open && (await isVisibleTo(user.id, "feature.learnerOpenSignup")))
      open = !(await admin.from("profiles").update({ status: "active" }).eq("id", user.id)).error;
    const asked = granted.error
      ? granted
      : await admin.from("learner_requests").insert({
          user_id: user.id,
          invite_id: inviteId,
          status: open ? "approved" : "pending",
          decided_at: open ? now : null,
        });
    if (asked.error) {
      await admin.from("profiles").delete().eq("id", user.id); // no half-made learner
      return { error: "failed" };
    }
    await supabase.rpc("log_audit", {
      p_action: open ? "learner.join" : "learner.request",
      p_target_table: "profiles",
      p_target_id: user.id,
      p_school: schoolId,
      p_details: { invite_id: inviteId },
    });
    // A free trial (the Owner's switch): in at once, for a few days, still waiting for approval.
    const waits = !open;
    if (waits && (await isVisibleTo(user.id, "feature.learnerTrial"))) {
      await admin
        .from("learner_requests")
        .update({ trial_ends_at: trialEnd() })
        .eq("user_id", user.id);
      open = !(await admin.from("profiles").update({ status: "active" }).eq("id", user.id)).error;
    }
    // Let the Owner know someone is waiting (never a reason for the sign-up to fail).
    const ownerEmail = serverEnv().OWNER_NOTIFY_EMAIL;
    if (waits && ownerEmail)
      await getMailer()
        .then((mailer) =>
          mailer.send(
            requestEmail(
              ownerEmail,
              { name: input.data.full_name, email: user.email ?? "" },
              `${serverEnv().NEXT_PUBLIC_APP_URL}/en/owner/learners`,
            ),
          ),
        )
        .catch(() => undefined);
  }
  if (existing) {
    if (!open) await supabase.auth.signOut();
    redirect({ href: open ? "/placement" : "/learner/pending", locale: input.data.locale });
    return {};
  }
  // From now on a username and a strong password, not the email (kept to contact them).
  const login = await switchToUsername(user.id, "GE").catch(() => null);
  if (!login) return { error: "failed" };
  await supabase.auth.signOut();
  if (open) {
    // A fresh session for the new sign-in, so the old email session doesn't linger.
    await supabase.auth.signInWithPassword({
      email: login.email,
      password: pinPassword(login.email, login.password),
    });
  }
  // In at once: the free placement test comes first (it can be skipped).
  return {
    login: { username: login.username, password: login.password },
    next: open ? "/placement" : "/learner/pending",
  };
}
