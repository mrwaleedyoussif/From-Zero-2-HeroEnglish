import "server-only";
import { audienceFor } from "@/features/departments/catalog";
import { departmentOfStrand, showsMocks } from "@/features/departments/content-limit";
import {
  allDepartments,
  contentLimit,
  departmentsForLearner,
  departmentsForStaff,
  userStates,
} from "@/features/departments/states";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Who may open a strand's units: staff who may see content (to preview), and learners whose
 * department list offers that strand as open. Units hold answer keys, so learners never read
 * the table themselves: after this check the server reads for them.
 */
export async function mayOpenStrand(actor: Actor, strand: string): Promise<boolean> {
  if (await canSomewhere(actor, "content:view")) {
    const mine = departmentOfStrand(await departmentsForStaff(actor.effective.id), strand);
    // A course outside every department stays open to staff, as before.
    return mine ? !mine.soon : !departmentOfStrand(allDepartments(), strand);
  }
  const schoolId = actor.effective.school_id;
  if (!schoolId) return false;
  const db = await createClient();
  const { data: school } = await db
    .from("schools")
    .select("code, name_en")
    .eq("id", schoolId)
    .maybeSingle();
  const audience = school && audienceFor(school);
  return (await departmentsForLearner(audience ?? null, actor.effective.id)).some(
    (d) => !d.soon && (d.strand === strand || d.strands?.includes(strand)),
  );
}

/**
 * The courses a person may open, for searching: null means every course (staff who may see
 * content); learners get the strands of the departments open to them.
 */
export async function openStrands(actor: Actor): Promise<string[] | null> {
  if (await canSomewhere(actor, "content:view")) {
    if ((await userStates(actor.effective.id)).size === 0) return null;
    return (await departmentsForStaff(actor.effective.id))
      .filter((d) => !d.soon)
      .flatMap((d) => d.strands ?? (d.strand ? [d.strand] : []));
  }
  const schoolId = actor.effective.school_id;
  if (!schoolId) return [];
  const db = await createClient();
  const { data: school } = await db
    .from("schools")
    .select("code, name_en")
    .eq("id", schoolId)
    .maybeSingle();
  const audience = school && audienceFor(school);
  return (await departmentsForLearner(audience ?? null, actor.effective.id))
    .filter((d) => !d.soon)
    .flatMap((d) => d.strands ?? (d.strand ? [d.strand] : []));
}

/** STEP's mock exams: the department is open to the person, and the exams were not kept back. */
export async function mayOpenMocks(actor: Actor): Promise<boolean> {
  if (!(await mayOpenStrand(actor, "SG"))) return false;
  if (await canSomewhere(actor, "content:view")) return true;
  return showsMocks(await contentLimit(actor.effective.id));
}

/** MAP Growth practice: its two courses, Reading and Language Usage. */
export const MAP_STRANDS = ["MR", "ML"] as const;
export const isMapStrand = (strand: string) => (MAP_STRANDS as readonly string[]).includes(strand);

/** One mock exam: MAP practice tests come with the MAP department, the others with STEP. */
export const mayOpenExam = (actor: Actor, examId: string): Promise<boolean> =>
  examId.startsWith("MAP-") ? mayOpenStrand(actor, MAP_STRANDS[0]) : mayOpenMocks(actor);
