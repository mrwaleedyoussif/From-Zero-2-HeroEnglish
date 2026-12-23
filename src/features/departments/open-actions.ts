"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, runAction } from "@/lib/action-result";
import { assertCanWrite, ForbiddenError } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { departmentHref, DEPARTMENT_STATES, type DepartmentState } from "./catalog";
import { allDepartments } from "./states";

const key = z.string().regex(/^[A-Za-z]{2,40}$/);
type Choices = Map<string, DepartmentState>;

/** Only the Owner (visibility:manage), and only departments with lessons can be opened. */
async function owner(choices: readonly (readonly [string, DepartmentState | "normal"])[]) {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, "visibility:manage", platformTarget);
  const all = new Map(allDepartments().map((d) => [d.key, d]));
  for (const [k, state] of choices) {
    const d = all.get(k);
    if (!d || (state === "open" && !departmentHref(d))) throw new ActionError("invalid");
  }
  return createClient();
}

/** Write one person's choices; the database function checks the right again and audits. */
async function save(db: Awaited<ReturnType<typeof createClient>>, user: string, mine: Choices) {
  const { error } = await db.rpc("set_user_departments", {
    p_user: user,
    p_items: [...mine].map(([department, state]) => ({ department, state })),
  });
  if (error) {
    if (error.code === "42501") throw new ForbiddenError("visibility:manage");
    throw new ActionError("failed");
  }
}

const done = (r: ActionResult): ActionResult => (r.ok ? { ok: true, message: "saved" } : r);

/**
 * Owner, on one person's page: each department open, closed ("soon"), hidden, or as their
 * list says (no choice). The form sends `state:<department>` for every department.
 */
export async function saveUserDepartments(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const user = z.guid().parse(form.get("user"));
    const mine: Choices = new Map();
    for (const [name, value] of form.entries()) {
      if (!name.startsWith("state:") || !value) continue;
      mine.set(key.parse(name.slice(6)), z.enum(DEPARTMENT_STATES).parse(value));
    }
    await save(await owner([...mine]), user, mine);
    revalidatePath("/", "layout");
    return undefined;
  }).then(done);
}

const many = z.object({
  users: z.array(z.guid()).min(1).max(50),
  departments: z.array(key).min(1).max(60),
  mode: z.enum([...DEPARTMENT_STATES, "normal"]),
});

/**
 * Owner → Departments: open, close or hide departments for several people at once, or put
 * them back as their list says. Each person's other choices stay as they were.
 */
export async function setForUsers(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = many.safeParse({
      users: form.getAll("user").map(String),
      departments: form.getAll("department").map(String),
      mode: form.get("mode"),
    });
    if (!parsed.success) throw new ActionError("openNothing");
    const i = parsed.data;
    const db = await owner(i.departments.map((d) => [d, i.mode]));
    const { data: rows, error } = await db
      .from("student_departments")
      .select("student_id, department, state")
      .in("student_id", i.users);
    if (error) throw new ActionError("failed");
    for (const user of i.users) {
      const mine: Choices = new Map(
        (rows ?? [])
          .filter((r) => r.student_id === user)
          .map((r) => [r.department, r.state as DepartmentState]),
      );
      for (const d of i.departments)
        if (i.mode === "normal") mine.delete(d);
        else mine.set(d, i.mode);
      await save(db, user, mine);
    }
    revalidatePath("/", "layout");
    return undefined;
  }).then(done);
}
