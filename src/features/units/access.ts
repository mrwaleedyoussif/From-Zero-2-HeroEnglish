import "server-only";
import { audienceFor } from "@/features/departments/catalog";
import { showsMocks } from "@/features/departments/content-limit";
import { contentLimit, departmentsForLearner } from "@/features/departments/states";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Who may open a strand's units: staff who may see content (to preview), and learners whose
 * department list offers that strand as open. Units hold answer keys, so learners never read
 * the table themselves: after this check the server reads for them.
 */
export async function mayOpenStrand(actor: Actor, strand: string): Promise<boolean> {
  if (await canSomewhere(actor, "content:view")) return true;
  const schoolId = actor.effective.school_id;
  if (!schoolId) return false;
  const db = await createClient();
  const { data: school } = await db
    .from("schools")
    .select("code, name_en")
    .eq("id", schoolId)
    .maybeSingle();
  const audience = school && audienceFor(school);
  return (
    !!audience &&
    (await departmentsForLearner(audience, actor.effective.id)).some(
      (d) => !d.soon && (d.strand === strand || d.strands?.includes(strand)),
    )
  );
}

/** STEP's mock exams: the department is open to the person, and the exams were not kept back. */
export async function mayOpenMocks(actor: Actor): Promise<boolean> {
  if (!(await mayOpenStrand(actor, "SG"))) return false;
  if (await canSomewhere(actor, "content:view")) return true;
  return showsMocks(await contentLimit(actor.effective.id));
}
