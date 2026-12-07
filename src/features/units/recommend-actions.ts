"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite, ForbiddenError } from "@/lib/auth/can";
import { classTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { courseLabel } from "./recommended";
import { localDay } from "@/lib/time";
import { LEVELS } from "./schema";

const ids = z.array(z.guid()).max(200);
const who = z.object({
  class_id: z.guid(),
  whole: z.boolean(),
  groups: ids,
  students: ids,
  note: z.string().trim().max(300).optional(),
  /** The day it should be done by ("YYYY-MM-DD"), today or later; it shows on the calendars. */
  due: z.iso
    .date()
    .refine((d) => d >= localDay(), "past")
    .optional(),
  /** Assigned (required, needs a date) rather than only recommended. */
  required: z.boolean(),
});
/** One unit from its own page, or the lessons ticked on a student's page. */
const unitInput = who.extend({ units: z.array(z.string().regex(/^[A-Z0-9-]{3,40}$/)).max(20) });
const courseInput = who.extend({
  strand: z.string().regex(/^[A-Z]{1,8}$/),
  level: z.enum(LEVELS).optional(),
});

const whoFrom = (form: FormData) => ({
  class_id: form.get("class_id"),
  whole: form.get("whole") === "on",
  groups: form.getAll("group").map(String),
  students: form.getAll("student").map(String),
  note: form.get("note") ?? undefined,
  due: form.get("due") || undefined,
  required: form.get("mode") === "assign",
});

/** Check the right to set lessons for the class, and turn the ticked boxes into targets. */
async function targetsOf(i: z.infer<typeof who>) {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, "lessons:assign", await classTarget(i.class_id));
  const targets = [
    ...(i.whole ? [{ type: "class", id: i.class_id }] : []),
    ...i.groups.map((id) => ({ type: "group", id })),
    ...i.students.map((id) => ({ type: "student", id })),
  ];
  if (targets.length === 0) throw new ActionError("workNobody");
  if (i.required && !i.due) throw new ActionError("needDate");
  return targets;
}

function refused(error: { code?: string; message: string }): never {
  if (error.code === "42501") throw new ForbiddenError("lessons:assign");
  throw new ActionError(error.message.includes("nobody") ? "workNobody" : "failed");
}

const sent =
  (required: boolean) =>
  (r: ActionResult): ActionResult =>
    r.ok ? { ok: true, message: required ? "assigned" : "recommended" } : r;

/** Sent only when set, so recommending works on a database without the newer columns. */
const extra = (i: z.infer<typeof who>) => ({
  ...(i.due ? { p_due: i.due } : {}),
  ...(i.required ? { p_required: true } : {}),
});

/**
 * A teacher recommends a unit to one student, some groups or the whole class. Needs the right
 * to set lessons for that class; the database function checks it again and reaches only
 * students of that class.
 */
export async function recommendUnit(_p: unknown, form: FormData): Promise<ActionResult> {
  const required = form.get("mode") === "assign";
  return runAction(async () => {
    const i = unitInput.parse({ ...whoFrom(form), units: form.getAll("unit").map(String) });
    if (i.units.length === 0) throw new ActionError("unitNone");
    const targets = await targetsOf(i);
    const db = await createClient();
    for (const unit of new Set(i.units)) {
      const { error } = await db.rpc("recommend_unit", {
        p_class: i.class_id,
        p_unit: unit,
        p_targets: targets,
        p_note: i.note ?? "",
        ...extra(i),
      });
      if (error) refused(error);
    }
    revalidatePath("/", "layout");
    return undefined;
  }).then(sent(required));
}

/** The same for a whole department (a course) or one level of it. */
export async function recommendCourse(_p: unknown, form: FormData): Promise<ActionResult> {
  const required = form.get("mode") === "assign";
  return runAction(async () => {
    const i = courseInput.parse({
      ...whoFrom(form),
      strand: form.get("strand"),
      level: form.get("level") || undefined,
    });
    const targets = await targetsOf(i);
    const db = await createClient();
    const { error } = await db.rpc("recommend_course", {
      p_class: i.class_id,
      p_strand: i.strand,
      p_level: i.level ?? "",
      p_label: await courseLabel(i.strand, i.level, "en"),
      p_targets: targets,
      p_note: i.note ?? "",
      ...extra(i),
    });
    if (error) refused(error);
    revalidatePath("/", "layout");
    return undefined;
  }).then(sent(required));
}
