import "server-only";
import { createClient } from "@/lib/supabase/server";
import { GENERAL_CODE } from "./general";
import { NO_CLASS } from "./place";

export const LIMIT = 300;

export interface LearnerFilters {
  q?: string;
  /** A class id, "none" (no class yet), or nothing for everyone. */
  in?: string;
}

/** The classes the Owner built, by school, and the staff a learner can be given to. */
export async function placeOptions() {
  const db = await createClient();
  const [schools, staff] = await Promise.all([
    db
      .from("schools")
      .select("id, code, name_en, name_ar, classes(id, code, status, academic_years(is_current))")
      .neq("code", GENERAL_CODE)
      .eq("status", "active")
      .order("name_en"),
    db
      .from("profiles")
      .select("id, full_name")
      .eq("kind", "staff")
      .eq("status", "active")
      .order("full_name")
      .limit(500),
  ]);
  if (schools.error) throw schools.error;
  return {
    staff: staff.data ?? [],
    schools: schools.data.map(({ classes, ...school }) => ({
      ...school,
      classes: classes
        .filter((c) => c.status === "active" && c.academic_years?.is_current)
        .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
    })),
  };
}
export type PlaceOptions = Awaited<ReturnType<typeof placeOptions>>;

// `placed` and `having` are second copies of the enrolments, used only to filter.
const COLUMNS =
  "id, full_name, username, email, enrolments(status, class_id, classes(code, schools(code, name_en, name_ar), teaching_assignments(teacher_id, profiles!teaching_assignments_teacher_id_fkey(full_name)))), placed:enrolments(id), having:enrolments(id)";

/** Active learners, in a school or not (RLS decides who is seen), at most 300, by name. */
export async function listLearners(filters: LearnerFilters) {
  const db = await createClient();
  let query = db
    .from("profiles")
    .select(COLUMNS, { count: "exact" })
    .eq("kind", "student")
    .eq("status", "active")
    .order("full_name")
    .limit(LIMIT);
  if (filters.in === NO_CLASS) {
    // Someone given to one teacher still has no class of a school.
    const { data } = await db.from("schools").select("id").eq("code", GENERAL_CODE).maybeSingle();
    query = query.eq("placed.status", "active").is("placed", null);
    if (data) query = query.neq("placed.school_id", data.id);
  } else if (filters.in)
    query = query
      .eq("having.status", "active")
      .eq("having.class_id", filters.in)
      .not("having", "is", null);
  const q = (filters.q ?? "").replace(/[%,()]/g, " ").trim();
  if (q) query = query.or(`full_name.ilike.%${q}%,username.ilike.%${q}%,email.ilike.%${q}%`);
  const { data, error, count } = await query;
  if (error) throw error;
  const learners = data.map(({ enrolments, ...p }) => {
    const now = enrolments.flatMap((e) => (e.status === "active" && e.classes ? [e.classes] : []));
    return {
      id: p.id,
      name: p.full_name,
      login: p.username && !p.email ? p.username : (p.email ?? p.username ?? ""),
      email: p.email,
      username: p.username,
      classes: now.filter((c) => c.schools?.code !== GENERAL_CODE),
      teachers: now
        .filter((c) => c.schools?.code === GENERAL_CODE)
        .flatMap((c) => c.teaching_assignments)
        .map((a) => ({ id: a.teacher_id, name: a.profiles?.full_name ?? "" })),
    };
  });
  return { learners, total: count ?? learners.length };
}
export type ListedLearner = Awaited<ReturnType<typeof listLearners>>["learners"][number];
