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

const many = z.object({
  students: z.array(z.guid()).min(1).max(50),
  departments: z
    .array(z.string().regex(/^[A-Za-z]{2,40}$/))
    .min(1)
    .max(60),
  mode: z.enum(["open", "close"]),
});

/**
 * Owner: open (or close again) departments for several students at once. Each student's own
 * list of opened departments is added to or taken from; nothing else about them changes.
 */
export async function openForStudents(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = many.safeParse({
      students: form.getAll("student").map(String),
      departments: form.getAll("department").map(String),
      mode: form.get("mode"),
    });
    if (!parsed.success) throw new ActionError("openNothing");
    const i = parsed.data;
    const actor = await getActor();
    if (!actor) throw new ActionError("signedOut");
    await assertCanWrite(actor, "visibility:manage", platformTarget);
    const real = new Set(
      allDepartments()
        .filter((d) => departmentHref(d))
        .map((d) => d.key),
    );
    if (i.departments.some((d) => !real.has(d))) throw new ActionError("invalid");
    const db = await createClient();
    const { data: rows, error: readError } = await db
      .from("student_departments")
      .select("student_id, department")
      .in("student_id", i.students);
    if (readError) throw new ActionError("failed");
    for (const student of i.students) {
      const now = new Set(
        (rows ?? []).filter((r) => r.student_id === student).map((r) => r.department),
      );
      for (const d of i.departments)
        if (i.mode === "open") now.add(d);
        else now.delete(d);
      const { error } = await db.rpc("set_student_departments", {
        p_student: student,
        p_departments: [...now],
      });
      if (error) {
        if (error.code === "42501") throw new ForbiddenError("visibility:manage");
        throw new ActionError("failed");
      }
    }
    revalidatePath("/", "layout");
    return undefined;
  }).then((r) => (r.ok ? { ok: true, message: "saved" } : r));
}
