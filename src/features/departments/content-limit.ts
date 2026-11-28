import type { Department } from "./catalog";

/**
 * What one student has been limited to (table student_content). No limit = the student sees
 * everything their school offers. A department listed whole shows all of it; otherwise only
 * its listed levels and units.
 */
export interface ContentRow {
  department: string;
  level: string | null;
  unit_id: string | null;
}
export interface ContentLimit {
  whole: Set<string>;
  levels: Map<string, Set<string>>;
  units: Map<string, Set<string>>;
}

export function limitFrom(rows: ContentRow[]): ContentLimit | null {
  if (rows.length === 0) return null;
  const limit: ContentLimit = { whole: new Set(), levels: new Map(), units: new Map() };
  const add = (map: Map<string, Set<string>>, key: string, value: string) =>
    map.set(key, (map.get(key) ?? new Set()).add(value));
  for (const r of rows) {
    if (r.unit_id) add(limit.units, r.department, r.unit_id);
    else if (r.level) add(limit.levels, r.department, r.level);
    else limit.whole.add(r.department);
  }
  return limit;
}

/** STEP's mock exams are ticked on their own: kept in the list under this name. */
export const MOCKS = "stepMocks";
const STEP = "step";

/** Whether any of the department is shown to the student. */
export const showsDepartment = (limit: ContentLimit | null, key: string) =>
  !limit ||
  limit.whole.has(key) ||
  limit.levels.has(key) ||
  limit.units.has(key) ||
  (key === STEP && limit.whole.has(MOCKS));

/** Mock exams: with the whole STEP department, or when ticked themselves. */
export const showsMocks = (limit: ContentLimit | null) =>
  !limit || limit.whole.has(STEP) || limit.whole.has(MOCKS);

/** A unit chosen by name or by its level (not just through its whole department). */
export const picksUnit = (
  limit: ContentLimit | null,
  key: string,
  u: { id: string; level: string },
) => !!limit && (!!limit.units.get(key)?.has(u.id) || !!limit.levels.get(key)?.has(u.level));

export const showsUnit = (
  limit: ContentLimit | null,
  key: string,
  u: { id: string; level: string },
) => !limit || limit.whole.has(key) || picksUnit(limit, key, u);

/** The department a strand of units belongs to (STEP has four strands). */
export const departmentOfStrand = (list: readonly Department[], strand: string) =>
  list.find((d) => d.strand === strand || d.strands?.includes(strand));
