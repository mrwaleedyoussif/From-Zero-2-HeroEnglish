import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { type ContentLimit, limitFrom, showsDepartment } from "./content-limit";
import {
  applyStates,
  CATALOG,
  type Department,
  departmentHref,
  type DepartmentState,
  LIST,
} from "./catalog";

/**
 * The Owner's choices for everyone, read once per request. The table is not secret (every
 * learner sees the result), so it is read with the server's own client.
 */
export const departmentStates = cache(async (): Promise<Map<string, DepartmentState>> => {
  const { data } = await createAdminClient()
    .from("department_states")
    .select("department, state")
    .eq("audience", LIST)
    .limit(1000);
  return new Map((data ?? []).map((d) => [d.department, d.state as DepartmentState]));
});

/** The departments learners see, in order: open ones, "soon" ones; hidden ones left out. */
export async function listedDepartments(): Promise<Department[]> {
  return applyStates(await departmentStates());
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
  // In the catalogue's order, whether the list has the department or only this person does.
  return all.flatMap((full) => {
    const state = mine.get(full.key);
    const listed = list.find((l) => l.key === full.key);
    if (state === "hidden") return [];
    if (state === "soon") return [{ ...full, soon: true }];
    if (state === "open" && departmentHref(full)) return [{ ...full, soon: false }];
    return listed ? [listed] : [];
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
 * One learner's departments: the list everyone has, less what has been kept from them, with
 * the Owner's choices for them alone (opened, closed or hidden).
 */
export async function departmentsForLearner(studentId: string): Promise<Department[]> {
  const [limit, mine] = await Promise.all([contentLimit(studentId), userStates(studentId)]);
  const list = (await listedDepartments()).filter((d) => showsDepartment(limit, d.key));
  return withMine(list, mine);
}

/** Staff who may see content: every department, less what the Owner closed for them. */
export async function departmentsForStaff(userId: string): Promise<Department[]> {
  return withMine(allDepartments(), await userStates(userId));
}

/**
 * Every department, for staff who may see content: each one that has lessons behind it can be
 * opened, whatever learners are shown.
 */
export const allDepartments = (): Department[] =>
  CATALOG.map((d) => ({ ...d, hidden: undefined, soon: !departmentHref(d) }));
