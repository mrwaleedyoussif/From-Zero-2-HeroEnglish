"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { assertCanWrite, can } from "@/lib/auth/can";
import { classTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { GENERAL_CODE } from "@/features/learners/general";
import { createClient } from "@/lib/supabase/server";
import { closeAccount } from "./disable";

async function actor() {
  const a = await getActor();
  if (!a) throw new ActionError("signedOut");
  return a;
}
const done = () => revalidatePath("/[locale]", "layout");

/** Take one student out of a class. Their account and learning record stay. */
export async function removeStudent(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const i = z
      .object({ class_id: z.guid(), student_id: z.guid() })
      .parse(Object.fromEntries(form.entries()));
    await assertCanWrite(await actor(), "classes:remove", await classTarget(i.class_id));
    const db = await createClient();
    check(await db.rpc("remove_from_class", { p_class: i.class_id, p_student: i.student_id }));
    done();
  });
}

/**
 * Remove a whole class. With `close`, the accounts of its students who are in no other class
 * are closed too, where the member of staff may close accounts.
 */
export async function removeClass(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const i = z
      .object({ class_id: z.guid(), close: z.literal("on").optional() })
      .parse(Object.fromEntries(form.entries()));
    const a = await actor();
    await assertCanWrite(a, "classes:remove", await classTarget(i.class_id));
    const db = await createClient();
    // Decided before the class goes: afterwards its students are no longer "in a class of mine".
    const { data: before } = await db
      .from("enrolments")
      .select("student_id")
      .eq("class_id", i.class_id)
      .eq("status", "active")
      .limit(500);
    const mayClose = new Set<string>();
    if (i.close)
      for (const e of before ?? [])
        if (e.student_id !== a.real.id && (await can(a, "users:disable", { userId: e.student_id })))
          mayClose.add(e.student_id);
    const { data: students } = check(await db.rpc("remove_class", { p_class: i.class_id }));
    for (const id of (students ?? []).filter((s) => mayClose.has(s))) {
      const { count } = await db
        .from("enrolments")
        .select("id", { count: "exact", head: true })
        .eq("student_id", id)
        .eq("status", "active");
      if (!count) await closeAccount(id);
    }
    done();
  });
}

/** Owner: remove a general learner. Their account is closed; their record is kept. */
export async function removeLearner(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { user_id } = z.object({ user_id: z.guid() }).parse(Object.fromEntries(form.entries()));
    const a = await actor();
    if (user_id === a.real.id) throw new ActionError("notYourself");
    await assertCanWrite(a, "users:disable", { userId: user_id });
    const db = await createClient();
    const { data: p } = await db
      .from("profiles")
      .select("kind, schools(code)")
      .eq("id", user_id)
      .maybeSingle();
    if (p?.kind !== "student" || p.schools?.code !== GENERAL_CODE) throw new ActionError("invalid");
    await db.from("enrolments").update({ status: "left" }).eq("student_id", user_id);
    await closeAccount(user_id);
    done();
  });
}
