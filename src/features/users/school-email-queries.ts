import "server-only";
import { createClient } from "@/lib/supabase/server";
import { staffDomainFor, staffEmailFits } from "./school-email";

export interface StaffToMove {
  id: string;
  fullName: string;
  email: string | null;
  schoolCode: string;
}

/**
 * Staff of schools that ask for their own address (Andalus: @as.edu.sa) who still sign in with
 * another one. They keep working; the Owner moves them one by one (see email-actions.ts).
 */
export async function staffToMove(): Promise<StaffToMove[]> {
  const db = await createClient();
  const { data: schools } = await db.from("schools").select("id, code, name_en");
  const strict = (schools ?? []).filter((s) => staffDomainFor(s));
  if (!strict.length) return [];
  const byId = new Map(strict.map((s) => [s.id, s]));
  const { data: people } = await db
    .from("profiles")
    .select("id, full_name, email, school_id")
    .eq("kind", "staff")
    .eq("status", "active")
    .in("school_id", [...byId.keys()])
    .order("full_name");
  return (people ?? []).flatMap((p) => {
    const school = p.school_id ? byId.get(p.school_id) : undefined;
    if (!school || staffEmailFits(school, p.email)) return [];
    return [{ id: p.id, fullName: p.full_name, email: p.email, schoolCode: school.code }];
  });
}
