"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite, ForbiddenError } from "@/lib/auth/can";
import { classTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { localDay } from "@/lib/time";

/** Ticked boxes arrive as "class:<class id>" (the whole class) or "student:<class id>:<id>". */
const pick = z.string().regex(/^(class:[0-9a-f-]{36}|student:[0-9a-f-]{36}:[0-9a-f-]{36})$/);
const input = z.object({
  units: z.array(z.string().regex(/^[A-Z0-9-]{3,40}$/)).max(20),
  picks: z.array(pick).max(400),
  note: z.string().trim().max(300).optional(),
  due: z.iso
    .date()
    .refine((d) => d >= localDay(), "past")
    .optional(),
  required: z.boolean(),
});

/**
 * Give several lessons to several students, groups of them in different classes, in one go.
 * For each class the right to set lessons is checked here and again by the database function,
 * which reaches only students of that class and tells each one.
 */
export async function assignMany(_p: unknown, form: FormData): Promise<ActionResult> {
  const required = form.get("mode") === "assign";
  return runAction(async () => {
    const i = input.parse({
      units: form.getAll("unit").map(String),
      picks: form.getAll("pick").map(String),
      note: form.get("note") ?? undefined,
      due: form.get("due") || undefined,
      required,
    });
    if (i.units.length === 0) throw new ActionError("unitNone");
    if (i.picks.length === 0) throw new ActionError("workNobody");
    if (i.required && !i.due) throw new ActionError("needDate");
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");

    const byClass = new Map<string, { type: string; id: string }[]>();
    for (const p of i.picks) {
      const [type, cls, student] = p.split(":");
      if (!type || !cls) continue;
      const list = byClass.get(cls) ?? [];
      list.push(type === "class" ? { type, id: cls } : { type, id: student ?? "" });
      byClass.set(cls, list);
    }
    for (const cls of byClass.keys())
      await assertCanWrite(actor, "lessons:assign", await classTarget(cls));

    const db = await createClient();
    for (const [cls, targets] of byClass)
      for (const unit of new Set(i.units)) {
        const { error } = await db.rpc("recommend_unit", {
          p_class: cls,
          p_unit: unit,
          // The whole class covers its students.
          p_targets: targets.some((t) => t.type === "class")
            ? targets.filter((t) => t.type === "class")
            : targets,
          p_note: i.note ?? "",
          ...(i.due ? { p_due: i.due } : {}),
          ...(i.required ? { p_required: true } : {}),
        });
        if (error) {
          if (error.code === "42501") throw new ForbiddenError("lessons:assign");
          throw new ActionError(error.message.includes("nobody") ? "workNobody" : "failed");
        }
      }
    revalidatePath("/", "layout");
    return undefined;
  }).then((r) => (r.ok ? { ok: true, message: required ? "assigned" : "recommended" } : r));
}
