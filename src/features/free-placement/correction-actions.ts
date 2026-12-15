"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { aiReady } from "@/lib/ai";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { markTask } from "./task-ai";
import { taskById } from "./tasks";

const PAGE = "/[locale]/owner/corrections";

async function manager() {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, "billing:manage", platformTarget);
  return actor;
}

async function audit(action: string, id: string | null, details: Record<string, unknown>) {
  await (
    await createClient()
  ).rpc("log_audit", {
    p_action: action,
    p_target_table: id ? "placement_task_answers" : "free_placement_settings",
    p_target_id: id ?? undefined,
    p_details: JSON.parse(JSON.stringify(details)),
  });
}

/**
 * The Owner decides on a paid writing correction. Approve (once paid) marks the writing with
 * the AI reader at once; if that fails the request stays approved and can be marked again.
 * Decline lets the learner change the text and ask again.
 */
export async function decideCorrection(input: {
  id: string;
  approve: boolean;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { id, approve } = z.object({ id: z.string().uuid(), approve: z.boolean() }).parse(input);
    const actor = await manager();
    const admin = createAdminClient();
    const { data: row } = await admin
      .from("placement_task_answers")
      .select("id, task_id, answer, status, price")
      .eq("id", id)
      .eq("kind", "writing")
      .maybeSingle();
    if (!row) throw new ActionError("notFound");
    if (row.status !== "requested" && row.status !== "approved")
      throw new ActionError("alreadyAnswered");
    const task = taskById(row.task_id);
    if (!task) throw new ActionError("notFound");
    if (approve && !aiReady()) throw new ActionError("aiOff");
    const decided = { decided_by: actor.real.id, decided_at: new Date().toISOString() };
    if (!approve) {
      check(
        await admin
          .from("placement_task_answers")
          .update({ status: "declined", ...decided })
          .eq("id", id),
      );
      await audit("billing.correction_declined", id, { task: row.task_id });
      revalidatePath(PAGE, "page");
      return;
    }
    if (row.status === "requested") {
      check(
        await admin
          .from("placement_task_answers")
          .update({ status: "approved", ...decided })
          .eq("id", id),
      );
      await audit("billing.correction_approved", id, { task: row.task_id, price: row.price });
    }
    const marks = await markTask(task, row.answer);
    if (marks)
      check(
        await admin
          .from("placement_task_answers")
          .update({
            status: "marked",
            marks: JSON.parse(JSON.stringify(marks)),
            marked_at: new Date().toISOString(),
          })
          .eq("id", id),
      );
    revalidatePath(PAGE, "page");
    if (!marks) throw new ActionError("aiFailed");
  });
}

/** The price of one writing correction (US dollars), shown to learners before they ask. */
export async function setWritingPrice(input: { price: number }): Promise<ActionResult> {
  return runAction(async () => {
    const { price } = z.object({ price: z.number().min(0).max(1000) }).parse(input);
    await manager();
    check(
      await createAdminClient()
        .from("free_placement_settings")
        .update({ writing_price: price })
        .eq("id", true),
    );
    await audit("billing.writing_price", null, { price });
    revalidatePath(PAGE, "page");
  });
}
