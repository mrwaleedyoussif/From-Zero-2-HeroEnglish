import "server-only";
import { cache } from "react";
import { freePlaced } from "@/features/free-placement/placed";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseLevel } from "./order";
import type { Level } from "./schema";

/**
 * The learner's level from their newest placement result: the in-app placement test or the free
 * placement test (the level they chose, or the one it suggested); null before any test. Lower
 * levels open, the course starts at this one, higher ones open as the learner gets there.
 */
export const placedLevel = cache(async (studentId: string): Promise<Level | null> => {
  const { data } = await createAdminClient()
    .from("ability_estimates")
    .select("cefr, measured_at")
    .eq("student_id", studentId)
    .is("skill_id", null)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const app = courseLevel(data?.cefr);
  const free = await freePlaced(studentId);
  const fromFree = courseLevel(free?.level);
  if (app && fromFree && free)
    return Date.parse(free.at) > Date.parse(data?.measured_at ?? "") ? fromFree : app;
  return app ?? fromFree;
});
