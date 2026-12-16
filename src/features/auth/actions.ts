"use server";

import { cookies } from "next/headers";
import { redirect as externalRedirect } from "next/navigation";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { type Locale, locales } from "@/i18n/routing";
import { authEmail, ownAuthMail, sendAuthMail } from "@/lib/auth/auth-mail";
import { emailSignInAllowed } from "@/lib/auth/email-rule";
import { pinPassword } from "@/lib/auth/pin-password";
import { VIEW_AS_COOKIE, getActor } from "@/lib/auth/session";
import { studentEmail, studentLoginSchema } from "@/lib/auth/student-identity";
import { publicEnv } from "@/lib/env.public";
import { allow, clientIp, LIMITS } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FormState = {
  status: "idle" | "sent" | "error";
  message?: string;
  /** Typed values to keep after an error (React resets forms after an action). Never the PIN. */
  values?: Record<string, string>;
};

const localeSchema = z.enum(locales);

function callbackUrl(locale: Locale): string {
  return `${publicEnv().NEXT_PUBLIC_APP_URL}/auth/callback?locale=${locale}`;
}

/** Staff magic link. Invite-only: never creates accounts. Same reply whether or not the email exists. */
export async function sendMagicLink(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = z
    .object({ email: z.email().trim().toLowerCase(), locale: localeSchema })
    .safeParse({ email: form.get("email"), locale: form.get("locale") });
  const values = { email: String(form.get("email") ?? "") };
  if (!parsed.success) return { status: "error", message: "invalidEmail", values };
  const ip = await clientIp();
  if (
    !(await allow([
      { key: `link:ip:${ip}`, ...LIMITS.linkIp },
      { key: `link:email:${parsed.data.email}`, ...LIMITS.linkEmail },
    ]))
  )
    return { status: "error", message: "tooManyAttempts", values };

  if (ownAuthMail()) {
    // The app's own mail service sends the link. Invite-only: nothing is sent, and the reply
    // is the same, when the address has no active staff account.
    try {
      const admin = createAdminClient();
      const { data: staff } = await admin
        .from("profiles")
        .select("id")
        .eq("email", parsed.data.email)
        .eq("kind", "staff")
        .eq("status", "active")
        .maybeSingle();
      if (staff && (await emailSignInAllowed(staff.id, parsed.data.email))) {
        const { data: made } = await admin.auth.admin.generateLink({
          type: "magiclink",
          email: parsed.data.email,
          options: { redirectTo: callbackUrl(parsed.data.locale) },
        });
        const link = made.properties?.action_link;
        if (link)
          await sendAuthMail(authEmail("magiclink", parsed.data.email, link, parsed.data.locale));
      }
    } catch (e) {
      console.error("sign-in email failed", e);
    }
    return { status: "sent" };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: { shouldCreateUser: false, emailRedirectTo: callbackUrl(parsed.data.locale) },
  });
  if (error && error.status === 429) return { status: "error", message: "tooManyAttempts", values };
  return { status: "sent" };
}

export async function signInWithGoogle(form: FormData): Promise<void> {
  const locale = localeSchema.catch("en").parse(form.get("locale"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(locale) },
  });
  if (error || !data.url) {
    redirect({ href: { pathname: "/login", query: { error: "google_unavailable" } }, locale });
    return;
  }
  // External URL (Google consent screen): plain redirect, not the locale-aware one.
  externalRedirect(data.url);
}

/** Student sign-in: school code + username + PIN → synthetic email + password. */
export async function studentSignIn(_prev: FormState, form: FormData): Promise<FormState> {
  const locale = localeSchema.catch("en").parse(form.get("locale"));
  const parsed = studentLoginSchema.safeParse({
    schoolCode: form.get("schoolCode"),
    username: form.get("username"),
    pin: form.get("pin"),
  });
  const values = {
    schoolCode: String(form.get("schoolCode") ?? ""),
    username: String(form.get("username") ?? ""),
  };
  if (!parsed.success) return { status: "error", message: "wrongCredentials", values };
  const ip = await clientIp();
  const who = `${parsed.data.schoolCode ?? "id"}/${parsed.data.username}`.toLowerCase();
  if (
    !(await allow([
      { key: `pin:ip:${ip}`, ...LIMITS.pinIp },
      { key: `pin:user:${who}`, ...LIMITS.pinUser },
    ]))
  )
    return { status: "error", message: "tooManyAttempts", values };

  const supabase = await createClient();
  const email = studentEmail(parsed.data.schoolCode, parsed.data.username);
  const password = pinPassword(email, parsed.data.pin);
  let { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error && error.status !== 429 && parsed.data.schoolCode) {
    // Accounts made before PINs were keyed still hold the PIN itself: accept it this once,
    // re-key the account, and sign in again so the session belongs to the new password.
    const old = await supabase.auth.signInWithPassword({ email, password: parsed.data.pin });
    if (!old.error && old.data.user) {
      await createAdminClient().auth.admin.updateUserById(old.data.user.id, { password });
      ({ error } = await supabase.auth.signInWithPassword({ email, password }));
    }
  }
  if (error) {
    return {
      status: "error",
      message: error.status === 429 ? "tooManyAttempts" : "wrongCredentials",
    };
  }
  const actor = await getActor();
  if (!actor) {
    // A general learner may still be waiting for the Owner's approval: say so.
    const { data: who } = await supabase.auth.getUser();
    const { data: request } = who.user
      ? await createAdminClient()
          .from("learner_requests")
          .select("status")
          .eq("user_id", who.user.id)
          .maybeSingle()
      : { data: null };
    await supabase.auth.signOut();
    const message = request?.status === "pending" ? "pending" : "accountDisabled";
    return { status: "error", message, values };
  }
  // Right after sign-up a learner may be sent on to the placement test.
  redirect({ href: form.get("next") === "/placement" ? "/placement" : "/home", locale });
  return { status: "idle" };
}

export async function signOut(form: FormData): Promise<void> {
  const locale = localeSchema.catch("en").parse(form.get("locale"));
  const supabase = await createClient();
  await supabase.auth.signOut();
  (await cookies()).delete(VIEW_AS_COOKIE);
  redirect({ href: "/login", locale });
}
