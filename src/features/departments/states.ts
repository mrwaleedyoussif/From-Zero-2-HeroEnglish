import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { type ContentLimit, limitFrom, showsDepartment } from "./content-limit";
import {
  applyStates,
  AUDIENCES,
  type Audience,
  CATALOG,
  type Department,
  departmentHref,
  type DepartmentState,
  isAudience,
} from "./catalog";

/**
 * The Owner's choices for every audience, read once per request. The table is not secret (the
 * public departments page shows the result), so it is read with the server's own client.
 */
export const departmentStates = cache(
  async (): Promise<Map<Audience, Map<string, DepartmentState>>> => {
    const { data } = await createAdminClient()
      .from("department_states")
      .select("audience, department, state")
      .limit(1000);
    const out = new Map<Audience, Map<string, DepartmentState>>();
    for (const row of data ?? []) {
      if (!isAudience(row.audience)) continue;
      const list = out.get(row.audience) ?? new Map<string, DepartmentState>();
      list.set(row.department, row.state as DepartmentState);
      out.set(row.audience, list);
    }
    return out;
  },
);

/** The departments an audience sees, in order: open ones, "soon" ones; hidden ones left out. */
export async function departmentsFor(audience: Audience): Promise<Department[]> {
  return applyStates(audience, (await departmentStates()).get(audience) ?? new Map());
}

/**
 * Departments the Owner opened for this one student, whatever their list says. (Empty until
 * the table exists, so the site works before the database change is run.)
 */
export const openedFor = cache(async (studentId: string): Promise<Set<string>> => {
  const { data } = await createAdminClient()
    .from("student_departments")
    .select("department")
    .eq("student_id", studentId)
    .limit(60);
  return new Set((data ?? []).map((d) => d.department));
});

/**
 * What this student has been limited to, or null when they see everything (the usual case).
 * A department opened for them by name is theirs whole, even inside a limit.
 */
export const contentLimit = cache(async (studentId: string): Promise<ContentLimit | null> => {
  const [{ data }, opened] = await Promise.all([
    createAdminClient()
      .from("student_content")
      .select("department, level, unit_id")
      .eq("student_id", studentId)
      .limit(2000),
    openedFor(studentId),
  ]);
  const limit = limitFrom(data ?? []);
  if (limit) for (const key of opened) limit.whole.add(key);
  return limit;
});

/**
 * One learner's departments: their audience's list, less what has been kept from them, plus
 * the ones opened for them alone (a "Soon" one opens; one missing from the list is added).
 */
export async function departmentsForLearner(
  audience: Audience | null,
  studentId: string,
): Promise<Department[]> {
  const [limit, opened] = await Promise.all([contentLimit(studentId), openedFor(studentId)]);
  const list = audience
    ? (await departmentsFor(audience)).filter((d) => showsDepartment(limit, d.key))
    : [];
  if (opened.size === 0) return list;
  const extra = allDepartments().filter((d) => opened.has(d.key) && departmentHref(d));
  const mine = new Map(extra.map((d) => [d.key, d]));
  return [
    ...list.map((d) => mine.get(d.key) ?? d),
    ...extra.filter((d) => !list.some((l) => l.key === d.key)),
  ];
}

/**
 * Every department of every list, for staff who may see content: each one that has lessons
 * behind it can be opened, whatever learners are shown.
 */
export function allDepartments(): Department[] {
  const seen = new Map<string, Department>();
  for (const d of AUDIENCES.flatMap((a) => CATALOG[a]))
    if (!seen.has(d.key) || departmentHref(d)) seen.set(d.key, { ...d, soon: !departmentHref(d) });
  return [...seen.values()];
}
