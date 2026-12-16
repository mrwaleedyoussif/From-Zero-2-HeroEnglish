import "server-only";
import { cache } from "react";
import { freePlaced } from "@/features/free-placement/placed";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseLevel } from "./order";
import type { Level } from "./schema";

export interface Placement {
  /** The level the test placed the learner at ("Pre-A1", "A2+"). */
  current: string;
  /** The course level they start studying at. */
  start: Level;
  /** The free placement test's sitting, for the link to its result. */
  sitting: string | null;
  at: string;
}

/**
 * The learner's newest placement result: the in-app placement test or the free placement test
 * (its result, never a level picked by hand); null before any test.
 */
export const placement = cache(async (studentId: string): Promise<Placement | null> => {
  const { data } = await createAdminClient()
    .from("ability_estimates")
    .select("cefr, measured_at")
    .eq("student_id", studentId)
    .is("skill_id", null)
    .order("measured_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const appStart = courseLevel(data?.cefr);
  const app: Placement | null =
    appStart && data?.cefr
      ? { current: data.cefr, start: appStart, sitting: null, at: data.measured_at }
      : null;
  const free = await freePlaced(studentId);
  const freeStart = courseLevel(free?.start);
  const fromFree: Placement | null =
    free && freeStart
      ? { current: free.level, start: freeStart, sitting: free.id, at: free.at }
      : null;
  if (app && fromFree) return Date.parse(fromFree.at) > Date.parse(app.at) ? fromFree : app;
  return app ?? fromFree;
});

/**
 * The course level the learner starts at, from their newest placement result; null before any
 * test. Lower levels open, the course starts at this one, higher ones open as the learner gets
 * there.
 */
export const placedLevel = cache(
  async (studentId: string): Promise<Level | null> => (await placement(studentId))?.start ?? null,
);
