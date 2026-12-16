import "server-only";
import { isStudentEmail } from "@/lib/auth/student-identity";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { staffDomainFor, staffEmailFits } from "./school-email";

export interface EmailBlocked {
  id: string;
  fullName: string;
  email: string;
  schoolCode: string;
  /** Andalus staff: fixed by giving them their @as.edu.sa address, not a username. */
  andalus: boolean;
}

/** Every sign-in email (service role: profiles may hold a contact address instead). */
async function signInEmails(): Promise<Map<string, string>> {
  const admin = createAdminClient();
  const emails = new Map<string, string>();
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    for (const u of data?.users ?? []) if (u.email) emails.set(u.id, u.email);
    if ((data?.users.length ?? 0) < 1000) break;
  }
  return emails;
}

/**
 * People who can no longer sign in by email (see lib/auth/email-rule.ts): everyone but the
 * Owner and Andalus staff with @as.edu.sa. Read with the viewer's own rights, so only people
 * they may see are listed; the Owner moves each one to a username or a school email.
 */
export async function emailBlocked(): Promise<EmailBlocked[]> {
  const db = await createClient();
  const [emails, { data: people }, { data: owners }] = await Promise.all([
    signInEmails(),
    db
      .from("profiles")
      .select("id, full_name, kind, schools(code, name_en)")
      .eq("status", "active")
      .order("full_name"),
    db.from("user_roles").select("user_id, roles!inner(key)").eq("roles.key", "owner"),
  ]);
  const owner = new Set((owners ?? []).map((o) => o.user_id));
  return (people ?? []).flatMap((p) => {
    const email = emails.get(p.id);
    if (!email || isStudentEmail(email) || owner.has(p.id)) return [];
    const andalus = p.kind === "staff" && !!staffDomainFor(p.schools);
    if (andalus && staffEmailFits(p.schools, email)) return [];
    return [
      { id: p.id, fullName: p.full_name, email, schoolCode: p.schools?.code ?? "—", andalus },
    ];
  });
}

/** One person's sign-in address (service role): a username account's is never an inbox. */
export async function signInEmailOf(userId: string): Promise<string | null> {
  const { data } = await createAdminClient().auth.admin.getUserById(userId);
  return data.user?.email ?? null;
}
