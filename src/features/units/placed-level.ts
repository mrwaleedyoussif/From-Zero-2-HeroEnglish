import "server-only";
import { cache } from "react";
import { freePlacedLevel } from "@/features/free-placement/placed";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseLevel } from "./order";
import type { Level } from "./schema";

/**
 * The learner's level from their latest placement result in the app, else the free placement
 * test's (the level they chose, or the one it suggested); null before any test. Per request.
 */
export const placedLevel = cache(async (studentId: string): Promise<Level | null> => {
  const { data } = await createAdminClient()
    .from("ability_estimates")
    .select("cefr")
    .eq("student_id", studentId)
    .is("skill_id", null)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return courseLevel(data?.cefr) ?? courseLevel(await freePlacedLevel(studentId));
});
