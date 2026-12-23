import "server-only";
import { cache } from "react";
import type { Actor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Tables where a learner's first activity shows up: lessons, work, units, points, suggestions. */
const ACTIVITY = [
  "lesson_progress",
  "assignment_progress",
  "course_unit_progress",
  "xp_events",
  "unit_recommendations",
  "course_recommendations",
  "recommendations",
] as const;

/**
 * True for a learner who has done nothing yet and been given nothing: their home page would
 * be a column of empty cards, so it shows one "Start here" card instead.
 */
export const isStarter = cache(async (actor: Actor): Promise<boolean> => {
  const db = await createClient();
  const id = actor.effective.id;
  const counts = await Promise.all(
    ACTIVITY.map((table) =>
      db.from(table).select("student_id", { count: "exact", head: true }).eq("student_id", id),
    ),
  );
  return counts.every((r) => !r.error && (r.count ?? 0) === 0);
});
