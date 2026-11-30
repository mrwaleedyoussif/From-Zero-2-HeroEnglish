import "server-only";
import { inBatches, IN_BATCH } from "@/lib/supabase/batch";
import { createClient } from "@/lib/supabase/server";

export interface UserFilters {
  school?: string;
  kind?: "staff" | "student";
  /** A role id: people who hold it anywhere. */
  role?: string;
  /** A grade id: its students and the teachers of its classes. */
  grade?: string;
  /** A class id: its students and its teachers. */
  klass?: string;
  status?: "active" | "disabled";
  q?: string;
}

export const LIMIT = 300;
// `having` is a second copy of the roles, used only to filter by one role: the badges keep all.
const COLUMNS =
  "id, full_name, username, email, kind, status, school_id, schools(code), user_roles(roles(key, name_en, name_ar)), having:user_roles(role_id), enrolments(status, classes(code)), teaching_assignments(classes(code))";

type Db = Awaited<ReturnType<typeof createClient>>;

/** The people of some classes: students enrolled now, and their teachers. */
async function classPeople(db: Db, filters: UserFilters): Promise<string[]> {
  let classIds = filters.klass ? [filters.klass] : [];
  if (!filters.klass && filters.grade) {
    const { data, error } = await db
      .from("classes")
      .select("id")
      .eq("grade_id", filters.grade)
      .eq("status", "active");
    if (error) throw error;
    classIds = (data ?? []).map((c) => c.id);
  }
  if (classIds.length === 0) return [];
  const [students, teachers] = await Promise.all([
    db
      .from("enrolments")
      .select("student_id")
      .in("class_id", classIds)
      .eq("status", "active")
      .limit(5000),
    db.from("teaching_assignments").select("teacher_id").in("class_id", classIds).limit(5000),
  ]);
  if (students.error) throw students.error;
  if (teachers.error) throw teachers.error;
  return [
    ...new Set([
      ...(students.data ?? []).map((s) => s.student_id),
      ...(teachers.data ?? []).map((t) => t.teacher_id),
    ]),
  ];
}

/**
 * Users the signed-in user may see (RLS decides), filtered by school, type, role, grade,
 * class, status and a search, at most 300, sorted staff first then by name.
 */
export async function listUsers(filters: UserFilters) {
  const db = await createClient();
  const build = () => {
    let query = db.from("profiles").select(COLUMNS);
    if (filters.role) query = query.eq("having.role_id", filters.role).not("having", "is", null);
    if (filters.school) query = query.eq("school_id", filters.school);
    if (filters.kind) query = query.eq("kind", filters.kind);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.q) {
      const q = filters.q.replace(/[%,()]/g, " ").trim();
      query = query.or(`full_name.ilike.%${q}%,username.ilike.%${q}%,email.ilike.%${q}%`);
    }
    return query.order("kind").order("full_name");
  };
  if (!filters.grade && !filters.klass) {
    const { data, error } = await build().limit(LIMIT);
    if (error) throw error;
    return data ?? [];
  }
  const ids = await classPeople(db, filters);
  const { data, error } = await inBatches(ids, (batch) => build().in("id", batch), IN_BATCH);
  if (error) throw new Error(error.message);
  return (data ?? [])
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.full_name.localeCompare(b.full_name))
    .slice(0, LIMIT);
}

export type ListedUser = Awaited<ReturnType<typeof listUsers>>[number];

/** The classes a person is in (a student) or teaches (staff), by code. */
export function classesOf(u: ListedUser): string[] {
  const codes = [
    ...(u.enrolments ?? []).filter((e) => e.status === "active").map((e) => e.classes?.code),
    ...(u.teaching_assignments ?? []).map((t) => t.classes?.code),
  ];
  return [...new Set(codes.filter((c): c is string => !!c))].sort();
}
