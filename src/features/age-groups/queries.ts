import "server-only";
import { cache } from "react";
import { ageGroup } from "@/features/free-placement/levels";
import { lastAge } from "@/features/free-placement/placed";
import { createAdminClient } from "@/lib/supabase/admin";
import { type Group, isGroup } from "./groups";

export interface LearnerGroup {
  group: Group;
  /** Set by the Owner (false: from the age given in the placement test). */
  byHand: boolean;
  /** The group the age gives, if an age is known. */
  fromAge: Group | null;
}

/**
 * A learner's General English group: the Owner's choice, else the age they gave in their latest
 * placement test, else adults (no limit). Cached per request.
 */
export const learnerGroup = cache(async (userId: string): Promise<LearnerGroup> => {
  const [{ data, error }, years] = await Promise.all([
    createAdminClient().from("learner_groups").select("grp").eq("user_id", userId).maybeSingle(),
    lastAge(userId),
  ]);
  const fromAge = years == null ? null : ageGroup(years);
  // Before the database has the table (code deployed ahead of its migration): by age.
  if (!error && isGroup(data?.grp)) return { group: data.grp, byHand: true, fromAge };
  return { group: fromAge ?? "A", byHand: false, fromAge };
});
