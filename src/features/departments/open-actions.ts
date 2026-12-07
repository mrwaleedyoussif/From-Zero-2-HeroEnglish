"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite, ForbiddenError } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { departmentHref } from "./catalog";
import { allDepartments } from "./states";

const input = z.object({
  student: z.guid(),
  departments: z.array(z.string().regex(/^[A-Za-z]{2,40}$/)).max(60),
});

/**
 * Owner: open departments for one student, whatever their list says (a "Soon" or hidden one,
 * or one their school does not have). The ticked boxes replace the earlier choice; none ticked
 * takes them all back. The database function checks the right again and records the change.
 */
export async function saveStudentDepartments(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const i = input.parse({
      student: form.get("student"),
      departments: form.getAll("department").map(String),
    });
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "visibility:manage", platformTarget);
    // Only a department with lessons behind it can be opened.
    const real = new Set(
      allDepartments()
        .filter((d) => departmentHref(d))
        .map((d) => d.key),
    );
    if (i.departments.some((d) => !real.has(d))) throw new ActionError("invalid");
    const db = await createClient();
    const { error } = await db.rpc("set_student_departments", {
      p_student: i.student,
      p_departments: i.departments,
    });
    if (error) {
      if (error.code === "42501") throw new ForbiddenError("visibility:manage");
      throw new ActionError("failed");
    }
    revalidatePath("/", "layout");
    return undefined;
  }).then((r) => (r.ok ? { ok: true, message: "saved" } : r));
}
