import "server-only";
import { can } from "@/lib/auth/can";
import { classTarget } from "@/lib/auth/scope";
import type { Actor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export interface RosterClass {
  id: string;
  code: string;
  name: string | null;
  school: string;
}

/** This year's classes the member of staff may remove (or remove students from). */
export async function removableClasses(actor: Actor): Promise<RosterClass[]> {
  const db = await createClient();
  const { data } = await db
    .from("classes")
    .select("id, code, name, schools(name_en), academic_years!inner(is_current)")
    .eq("academic_years.is_current", true)
    .order("code")
    .limit(500);
  const out: RosterClass[] = [];
  for (const c of data ?? [])
    if (await can(actor, "classes:remove", await classTarget(c.id)))
      out.push({ id: c.id, code: c.code, name: c.name, school: c.schools?.name_en ?? "" });
  return out;
}
