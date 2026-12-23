import "server-only";
import { cache } from "react";
import { ageGroup } from "@/features/free-placement/levels";
import { lastAge } from "@/features/free-placement/placed";
import { createAdminClient } from "@/lib/supabase/admin";
import { gradeGroup, type Group, isGroup } from "./groups";

export interface LearnerGroup {
  group: Group;
  /** Set by the Owner (false: worked out from the grade or the age). */
  byHand: boolean;
  /** The group the learner has without the Owner's choice, and what says so. */
  auto: { group: Group; from: "grade" | "age" } | null;
}

/** The group of the grade a school student is in now (this year's class first). */
async function fromGrade(userId: string): Promise<Group | null> {
  const { data } = await createAdminClient()
    .from("enrolments")
    .select("classes(grades(code), academic_years(is_current))")
    .eq("student_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(10);
  const classes = (data ?? []).flatMap((e) => (e.classes ? [e.classes] : []));
  const now = classes.find((c) => c.academic_years?.is_current) ?? classes[0];
  return now?.grades ? gradeGroup(now.grades.code) : null;
}

/**
 * A learner's General English group: the Owner's choice, else their school grade, else the age
 * they gave in their latest placement test, else adults (no limit). Cached per request.
 */
export const learnerGroup = cache(async (userId: string): Promise<LearnerGroup> => {
  const [{ data, error }, grade, years] = await Promise.all([
    createAdminClient().from("learner_groups").select("grp").eq("user_id", userId).maybeSingle(),
    fromGrade(userId),
    lastAge(userId),
  ]);
  const auto = grade
    ? ({ group: grade, from: "grade" } as const)
    : years == null
      ? null
      : ({ group: ageGroup(years), from: "age" } as const);
  // Before the database has the table (code deployed ahead of its migration): worked out.
  if (!error && isGroup(data?.grp)) return { group: data.grp, byHand: true, auto };
  return { group: auto?.group ?? "A", byHand: false, auto };
});
