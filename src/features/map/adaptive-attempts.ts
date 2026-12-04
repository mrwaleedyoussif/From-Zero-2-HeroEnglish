import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Asked } from "./adaptive";
import type { MapSubject } from "./pack";

export interface AdaptiveAttempt {
  id: string;
  student_id: string;
  subject: MapSubject;
  grade: number;
  items: Asked[];
  current: string | null;
  finished_at: string | null;
  rit: number | null;
  score: number | null;
  created_at: string;
}
const COLUMNS =
  "id, student_id, subject, grade, items, current, finished_at, rit, score, created_at";

export async function adaptiveById(id: string): Promise<AdaptiveAttempt | null> {
  const { data } = await createAdminClient()
    .from("map_adaptive_attempts")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as AdaptiveAttempt) ?? null;
}

/**
 * A learner's sittings of one subject, newest first (all grades). `ready` is false when the
 * table is not there yet (the migration has not been run): the pages then leave the test out.
 */
export async function adaptiveSittings(
  studentId: string,
  subject?: MapSubject,
): Promise<{ ready: boolean; sittings: AdaptiveAttempt[] }> {
  let query = createAdminClient()
    .from("map_adaptive_attempts")
    .select(COLUMNS)
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(60);
  if (subject) query = query.eq("subject", subject);
  const { data, error } = await query;
  return { ready: !error, sittings: (data as unknown as AdaptiveAttempt[]) ?? [] };
}
