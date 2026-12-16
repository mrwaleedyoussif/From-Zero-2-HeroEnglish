"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { aiReady } from "@/lib/ai";
import { getActor } from "@/lib/auth/session";
import { allow } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { isVisible } from "@/lib/visibility/server";
import { markTask } from "./task-ai";
import { answersOf, ownSitting, writingPrice } from "./task-queries";
import { countWords, SPEAKING_TRIES } from "./tasks";

const uuid = z.string().uuid();
const writingSchema = z.object({ attempt: uuid, text: z.string().trim().min(1).max(6000) });
const speakingSchema = z.object({
  attempt: uuid,
  transcript: z.string().trim().min(1).max(6000),
  seconds: z.number().min(0).max(1200),
  confidence: z.number().min(0).max(1).nullable(),
});

async function learnerTask(attempt: string, kind: "writing" | "speaking") {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  const key = kind === "writing" ? "feature.freeWriting" : "feature.freeSpeaking";
  if (!(await isVisible(actor, key))) throw new ActionError("notAvailable");
  const own = await ownSitting(actor, attempt);
  const task = own?.tasks[kind];
  if (!own || !task) throw new ActionError("notFound");
  if (!(await allow([{ key: `task:${actor.real.id}`, max: 20, windowSec: 3600 }])))
    throw new ActionError("rateLimited");
  return { actor, task, before: (await answersOf(attempt))[kind] };
}

/**
 * The learner sends their writing and asks for a paid correction. It waits for the Owner, who
 * approves it once paid (outside the app); until then the text can still be changed.
 */
export async function askForCorrection(input: {
  attempt: string;
  text: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { attempt, text } = writingSchema.parse(input);
    if (countWords(text) < 3) throw new ActionError("invalid");
    const { actor, task, before } = await learnerTask(attempt, "writing");
    if (before && before.status !== "requested" && before.status !== "declined")
      throw new ActionError("alreadyAnswered");
    check(
      await createAdminClient()
        .from("placement_task_answers")
        .upsert(
          {
            attempt_id: attempt,
            user_id: actor.real.id,
            kind: "writing",
            task_id: task.id,
            answer: text,
            status: "requested",
            price: await writingPrice(),
            requested_at:
              before?.status === "requested" ? before.requestedAt : new Date().toISOString(),
          },
          { onConflict: "attempt_id,kind" },
        ),
    );
    revalidatePath("/[locale]/placement/result/[id]", "page");
  });
}

/** The learner's spoken answer (as the browser heard it), marked by the AI reader at once. */
export async function markSpeaking(input: {
  attempt: string;
  transcript: string;
  seconds: number;
  confidence: number | null;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { attempt, transcript, seconds, confidence } = speakingSchema.parse(input);
    const { actor, task, before } = await learnerTask(attempt, "speaking");
    if ((before?.tries ?? 0) >= SPEAKING_TRIES) throw new ActionError("alreadyAnswered");
    if (!aiReady()) throw new ActionError("aiOff");
    const words = countWords(transcript);
    const wpm = seconds > 0 ? Math.round((words / seconds) * 60) : 0;
    const marks = await markTask(task, transcript, [
      `Recording: ${Math.round(seconds)} seconds, ${words} words heard, ${wpm} words per minute.`,
      confidence === null
        ? "The browser did not report how sure it was of the words."
        : `The browser was ${Math.round(confidence * 100)}% sure of the words it heard.`,
    ]);
    // A try that could not be marked counts, but keeps the last marked answer on screen.
    const keep = !marks && before;
    const row = keep
      ? { tries: before.tries + 1 }
      : {
          answer: transcript,
          stats: { seconds: Math.round(seconds), words, wpm, confidence: confidence ?? -1 },
          status: marks ? "marked" : "submitted",
          marks: marks ? JSON.parse(JSON.stringify(marks)) : null,
          tries: (before?.tries ?? 0) + 1,
          marked_at: marks ? new Date().toISOString() : null,
        };
    check(
      await createAdminClient()
        .from("placement_task_answers")
        .upsert(
          {
            attempt_id: attempt,
            user_id: actor.real.id,
            kind: "speaking",
            task_id: task.id,
            answer: before?.answer ?? transcript,
            ...row,
          },
          { onConflict: "attempt_id,kind" },
        ),
    );
    revalidatePath("/[locale]/placement/result/[id]", "page");
    if (!marks) throw new ActionError("aiFailed");
  });
}
