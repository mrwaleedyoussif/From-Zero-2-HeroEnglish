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
 * The Owner's own choices for one person (any account): a department open whatever their list
 * says, closed ("soon") or hidden. Rows from before the choice had a state are "open".
 */
export const userStates = cache(async (userId: string): Promise<Map<string, DepartmentState>> => {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("student_departments")
    .select("department, state")
    .eq("student_id", userId)
    .limit(60);
  if (!error) return new Map((data ?? []).map((d) => [d.department, d.state as DepartmentState]));
  const { data: old } = await admin
    .from("student_departments")
    .select("department")
    .eq("student_id", userId)
    .limit(60);
  return new Map((old ?? []).map((d) => [d.department, "open" as const]));
});

/** A list with one person's own choices laid over it. */
function withMine(list: Department[], mine: Map<string, DepartmentState>): Department[] {
  if (mine.size === 0) return list;
  const all = allDepartments();
  const extra = all.filter(
    (d) =>
      // "Soon" is shown too, as its name says, even where their list has no such department.
      (mine.get(d.key) === "open" || mine.get(d.key) === "soon") &&
      departmentHref(d) &&
      !list.some((l) => l.key === d.key),
  );
  return [...list, ...extra].flatMap((d) => {
    const state = mine.get(d.key);
    const full = all.find((x) => x.key === d.key);
    if (state === "hidden") return [];
    if (state === "soon") return [{ ...d, soon: true }];
    if (state === "open" && full && departmentHref(full)) return [{ ...full, soon: false }];
    return [d];
  });
}

/**
 * What this student has been limited to, or null when they see everything (the usual case).
 * A department the Owner opened for them is theirs whole, even inside a limit.
 */
export const contentLimit = cache(async (studentId: string): Promise<ContentLimit | null> => {
  const [{ data }, mine] = await Promise.all([
    createAdminClient()
      .from("student_content")
      .select("department, level, unit_id")
      .eq("student_id", studentId)
      .limit(2000),
    userStates(studentId),
  ]);
  const limit = limitFrom(data ?? []);
  if (limit) for (const [key, state] of mine) if (state === "open") limit.whole.add(key);
  return limit;
});

/**
 * One learner's departments: their audience's list, less what has been kept from them, with
 * the Owner's choices for them alone (opened, closed or hidden).
 */
export async function departmentsForLearner(
  audience: Audience | null,
  studentId: string,
): Promise<Department[]> {
  const [limit, mine] = await Promise.all([contentLimit(studentId), userStates(studentId)]);
  const list = audience
    ? (await departmentsFor(audience)).filter((d) => showsDepartment(limit, d.key))
    : [];
  return withMine(list, mine);
}

/** Staff who may see content: every department, less what the Owner closed for them. */
export async function departmentsForStaff(userId: string): Promise<Department[]> {
  return withMine(allDepartments(), await userStates(userId));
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
