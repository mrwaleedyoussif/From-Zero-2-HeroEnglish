import "server-only";
import { getTranslations } from "next-intl/server";
import { CATALOG } from "@/features/departments/catalog";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Who recommended: a learner may not read staff profiles, so the server reads the names of
 * the people on the learner's own recommendations.
 */
async function staffNames(ids: (string | null)[]): Promise<Map<string, string>> {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  if (wanted.length === 0) return new Map();
  const { data } = await createAdminClient()
    .from("profiles")
    .select("id, full_name")
    .in("id", wanted);
  return new Map((data ?? []).map((p) => [p.id, p.full_name]));
}

/** Units a teacher recommended to this learner, newest first, with whether each is finished. */
export async function recommendedUnits(actor: Actor) {
  const db = await createClient();
  const id = actor.effective.id;
  const [{ data: recs }, { data: done }] = await Promise.all([
    db
      .from("unit_recommendations")
      .select("unit_id, note, created_at, recommended_by, required, due_on")
      .eq("student_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("course_unit_progress")
      .select("unit_id")
      .eq("student_id", id)
      .not("completed_at", "is", null)
      .limit(1000),
  ]);
  const finished = new Set((done ?? []).map((d) => d.unit_id));
  // Learners never read the units table (it holds answer keys): the server reads the titles.
  const ids = (recs ?? []).map((r) => r.unit_id);
  const { data: units } = ids.length
    ? await createAdminClient()
        .from("course_units")
        .select("id, title, strand, level")
        .in("id", ids)
        .eq("status", "active")
    : { data: [] };
  const names = await staffNames((recs ?? []).map((r) => r.recommended_by));
  return (recs ?? []).flatMap((r) => {
    const unit = units?.find((u) => u.id === r.unit_id);
    return unit
      ? [
          {
            id: unit.id,
            title: unit.title,
            strand: unit.strand,
            level: unit.level,
            note: r.note,
            from: names.get(r.recommended_by ?? "") ?? "",
            done: finished.has(unit.id),
            required: r.required,
            due: r.due_on,
          },
        ]
      : [];
  });
}

/** How many students a unit was recommended to by the people this member of staff may see. */
export async function recommendedCount(unitId: string): Promise<number> {
  const db = await createClient();
  const { count } = await db
    .from("unit_recommendations")
    .select("id", { count: "exact", head: true })
    .eq("unit_id", unitId);
  return count ?? 0;
}

const STEP_BOOKLETS = ["SG", "SR", "SL", "SC"];

/** A course's name as people read it, with its level when one is meant: "Reading · A2". */
export async function courseLabel(
  strand: string,
  level: string | null | undefined,
  locale: string,
) {
  const td = await getTranslations({ locale, namespace: "Departments" });
  const department = Object.values(CATALOG)
    .flat()
    .find((d) => d.strand === strand);
  let name = strand;
  if (STEP_BOOKLETS.includes(strand)) {
    const ts = await getTranslations({ locale, namespace: "Step" });
    name = `${td("names.step")} · ${ts(`booklets.${strand}`)}`;
  } else if (strand === "MR" || strand === "ML") {
    const tm = await getTranslations({ locale, namespace: "Map" });
    name = `${td("names.mapTest")} · ${tm(`subjects.${strand === "MR" ? "reading" : "language"}`)}`;
  } else if (department) name = td(`names.${department.key}`);
  return level ? `${name} · ${level}` : name;
}

/** Departments and levels a teacher recommended to this learner, newest first. */
export async function recommendedCourses(actor: Actor) {
  const db = await createClient();
  const { data } = await db
    .from("course_recommendations")
    .select("strand, level, note, created_at, recommended_by, required, due_on")
    .eq("student_id", actor.effective.id)
    .order("created_at", { ascending: false })
    .limit(30);
  const names = await staffNames((data ?? []).map((r) => r.recommended_by));
  return (data ?? []).map((r) => ({
    strand: r.strand,
    level: r.level,
    note: r.note,
    from: names.get(r.recommended_by ?? "") ?? "",
    required: r.required,
    due: r.due_on,
  }));
}
