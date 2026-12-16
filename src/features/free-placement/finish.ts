import "server-only";
import { check } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import { asJson, type Sitting } from "./attempts";
import { LEVELS } from "./levels";
import { summarise } from "./result";
import { placeLimit } from "./stretch";
import type { AskedItem } from "./sitting";

/** What to write when a test ends: the time, the level, the score and the full result. */
export function finished(items: readonly AskedItem[], top?: number) {
  const result = summarise(items, top === undefined ? top : placeLimit(items, top));
  return {
    finished_at: new Date().toISOString(),
    level: LEVELS[result.level],
    score: result.score,
    result: asJson(result),
  };
}

export type Ended = { done: string } | { gone: true };

/**
 * The clock ran out: the test ends with the answers given so far. With no answer at all there
 * is nothing to show, so the sitting is dropped and the taker starts again.
 */
export async function timeUp(s: Sitting): Promise<Ended> {
  const db = createAdminClient();
  if (s.finishedAt) return { done: s.id };
  if (s.items.length === 0) {
    check(await db.from("free_placement_attempts").delete().eq("id", s.id).is("finished_at", null));
    return { gone: true };
  }
  check(
    await db
      .from("free_placement_attempts")
      .update({ queue: asJson([]), ...finished(s.items, s.top) })
      .eq("id", s.id)
      .is("finished_at", null),
  );
  return { done: s.id };
}
