import "server-only";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { recommendedUnits } from "./recommended";

export interface NextStep {
  kind: "teacher" | "resume";
  href: string;
  title: string;
  required: boolean;
  due: string | null;
}

/**
 * The one thing a learner should do next: work from their teacher first (required before
 * suggested, the nearest date first), else the unit they last worked on and did not finish.
 * Null when there is neither.
 */
export async function nextStep(actor: Actor): Promise<NextStep | null> {
  const given = (await recommendedUnits(actor))
    .filter((u) => !u.done)
    .sort(
      (a, b) =>
        Number(b.required) - Number(a.required) || (a.due ?? "9999").localeCompare(b.due ?? "9999"),
    )[0];
  if (given)
    return {
      kind: "teacher",
      href: `/student/units/${given.strand}/${given.id}`,
      title: given.title,
      required: given.required,
      due: given.due,
    };
  // Learners never read the units table: the server reads the title of their own unit.
  const admin = createAdminClient();
  const { data: last } = await admin
    .from("course_unit_progress")
    .select("unit_id, course_units(title, strand, status)")
    .eq("student_id", actor.effective.id)
    .is("completed_at", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const unit = last?.course_units;
  if (!last || !unit || unit.status !== "active") return null;
  return {
    kind: "resume",
    href: `/student/units/${unit.strand}/${last.unit_id}`,
    title: unit.title,
    required: false,
    due: null,
  };
}
