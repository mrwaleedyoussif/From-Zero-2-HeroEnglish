"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite, ForbiddenError } from "@/lib/auth/can";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const key = z.string().regex(/^[A-Za-z]{2,40}$/);
/** Ticked boxes arrive as "department", "department|level" and "department|unit id". */
const pair = (second: RegExp) =>
  z
    .string()
    .transform((v) => v.split("|"))
    .pipe(z.tuple([key, z.string().regex(second)]));
const input = z.object({
  student: z.guid(),
  mode: z.enum(["all", "only"]),
  departments: z.array(key).max(60),
  levels: z.array(pair(/^[A-C][12]\+?$/)).max(400),
  units: z.array(pair(/^[A-Z0-9-]{3,40}$/)).max(1400),
});

/**
 * Choose what one student is shown: everything (the usual case), or only the departments,
 * levels and units ticked. Needs the right to set lessons for that student; the database
 * function checks it again and records the change.
 */
export async function saveStudentContent(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const i = input.parse({
      student: form.get("student"),
      mode: form.get("mode"),
      departments: form.getAll("department").map(String),
      levels: form.getAll("level").map(String),
      units: form.getAll("unit").map(String),
    });
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "lessons:assign", { userId: i.student });
    // A whole department already covers its levels and units; a level covers its units.
    const whole = new Set(i.departments);
    const items =
      i.mode === "all"
        ? []
        : [
            ...i.departments.map((department) => ({ department })),
            ...i.levels
              .filter(([d]) => !whole.has(d))
              .map(([department, level]) => ({ department, level })),
            ...i.units
              .filter(([d]) => !whole.has(d))
              .map(([department, unit]) => ({ department, unit })),
          ];
    if (i.mode === "only" && items.length === 0) throw new ActionError("contentNothing");
    const db = await createClient();
    const { error } = await db.rpc("set_student_content", { p_student: i.student, p_items: items });
    if (error) {
      if (error.code === "42501") throw new ForbiddenError("lessons:assign");
      throw new ActionError("failed");
    }
    revalidatePath("/", "layout");
    return undefined;
  }).then((r) => (r.ok ? { ok: true, message: "saved" } : r));
}
