"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { picks } from "@/features/mocks/schema";
import { MAP_STRANDS, mayOpenStrand } from "@/features/units/access";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/db";
import { ADAPTIVE_LENGTH, type Asked, pickNext, ritEstimate } from "./adaptive";
import { adaptiveById, adaptiveSittings } from "./adaptive-attempts";
import { adaptivePool } from "./adaptive-pool";
import { MAP_GRADES, MAP_SUBJECTS } from "./pack";

const sittingOf = z.object({
  subject: z.enum(MAP_SUBJECTS),
  grade: z.number().refine((g) => (MAP_GRADES as readonly number[]).includes(g)),
});

async function learner() {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  if (actor.viewAs) throw new ActionError("readOnly");
  if (!(await mayOpenStrand(actor, MAP_STRANDS[0]))) throw new ActionError("forbidden");
  return actor;
}

/** Start an adaptive test (or carry on with the one already started for that subject). */
export async function startAdaptive(
  subject: string,
  grade: number,
): Promise<ActionResult<{ attempt: string }>> {
  return runAction(async () => {
    const actor = await learner();
    const which = sittingOf.parse({ subject, grade });
    const { sittings } = await adaptiveSittings(actor.effective.id, which.subject);
    const open = sittings.find((s) => !s.finished_at);
    if (open) return { attempt: open.id };
    const pool = await adaptivePool(which.subject);
    const first = pickNext(pool.items, [], pool.start.get(which.grade) ?? 1, crypto.randomUUID());
    if (!first) throw new ActionError("failed");
    const { data, error } = await createAdminClient()
      .from("map_adaptive_attempts")
      .insert({
        student_id: actor.effective.id,
        school_id: actor.effective.school_id,
        subject: which.subject,
        grade: which.grade,
        current: first.id,
      })
      .select("id")
      .single();
    if (error || !data) throw new ActionError("failed");
    revalidatePath("/[locale]/student/map", "layout");
    return { attempt: data.id };
  });
}

/**
 * Mark the answer to the question on screen and choose the next one: harder after a right
 * answer, easier after a wrong one. After the last question the sitting is finished.
 */
export async function answerAdaptive(
  attemptId: string,
  questionId: string,
  choice: string,
): Promise<ActionResult<{ done: boolean }>> {
  return runAction(async () => {
    const actor = await learner();
    const letters = z
      .string()
      .regex(/^[a-e](,[a-e])*$/)
      .parse(choice);
    const attempt = await adaptiveById(z.guid().parse(attemptId));
    if (!attempt || attempt.student_id !== actor.effective.id) throw new ActionError("forbidden");
    // A second click, or an old tab: the page shows where the sitting really is.
    if (attempt.finished_at || attempt.current !== questionId) return { done: false };
    const pool = await adaptivePool(attempt.subject);
    const item = pool.items.find((p) => p.id === questionId);
    const question = pool.question.get(questionId);
    if (question && letters.split(",").length > picks(question.answer))
      throw new ActionError("failed");
    // A question that is no longer in the bank is passed over, not marked.
    const items: Asked[] =
      item && question
        ? [
            ...attempt.items,
            {
              id: item.id,
              level: item.level,
              goal: item.goal,
              choice: letters,
              right: letters === question.answer,
            },
          ]
        : attempt.items;
    const next =
      items.length >= ADAPTIVE_LENGTH
        ? null
        : pickNext(pool.items, items, pool.start.get(attempt.grade) ?? 1, attempt.id);
    const { error } = await createAdminClient()
      .from("map_adaptive_attempts")
      .update({
        items: items as unknown as NonNullable<Json>,
        current: next?.id ?? null,
        ...(next
          ? {}
          : {
              finished_at: new Date().toISOString(),
              rit: ritEstimate(items),
              score: items.filter((a) => a.right).length,
            }),
      })
      .eq("id", attempt.id)
      .eq("current", questionId)
      .is("finished_at", null);
    if (error) throw new ActionError("failed");
    revalidatePath("/[locale]/student/map", "layout");
    return { done: !next };
  });
}
