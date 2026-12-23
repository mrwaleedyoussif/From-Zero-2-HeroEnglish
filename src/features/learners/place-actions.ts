"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { provisionStudent, roleIdByKey } from "@/features/users/provision";
import { STUDENT_ROLE_KEY } from "@/features/users/config";
import { ActionError, type ActionResult, check, runAction } from "@/lib/action-result";
import { assertCanWrite } from "@/lib/auth/can";
import { platformTarget } from "@/lib/auth/scope";
import { getActor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { GENERAL_CODE, generalSchoolId } from "./general";
import { readPlace } from "./place";

const ids = z.array(z.guid()).min(1).max(200);

async function owner(permission: "classes:manage" | "users:create") {
  const actor = await getActor();
  if (!actor) throw new ActionError("signedOut");
  await assertCanWrite(actor, permission, platformTarget);
  return createClient();
}
type Db = Awaited<ReturnType<typeof createClient>>;

/** All of them or none; the database checks the right again and writes the audit log. */
async function place(db: Db, learners: string[], classId?: string) {
  const result = await db.rpc("place_learners", { p_students: learners, p_class: classId });
  if (result.error?.details === "old_card") throw new ActionError("oldCard");
  check(result);
}

/** One teacher has them, without a class: nobody else but the Owner sees them. */
async function giveTo(db: Db, teacher: string, learners: string[]) {
  const outside = async () => {
    const { data } = check(
      await db.from("profiles").select("id, schools(code)").in("id", learners).limit(200),
    );
    return (data ?? []).filter((p) => p.schools?.code !== GENERAL_CODE).map((p) => p.id);
  };
  const leaving = await outside();
  if (leaving.length > 0) {
    await place(db, leaving);
    // A learner with an older school-code card stays in that school.
    if ((await outside()).length > 0) throw new ActionError("oldCard");
  }
  for (const learner of learners)
    check(await db.rpc("assign_learner_teacher", { p_learner: learner, p_teacher: teacher }));
  await db.rpc("log_audit", {
    p_action: "learner.assign_teacher",
    p_target_table: "profiles",
    p_target_id: teacher,
    p_details: { learners },
  });
}

/**
 * Owner: move the ticked learners to a class of any school, out of their class, or to one
 * teacher. A learner has one class at a time and their results go with them.
 */
export async function placeLearners(_p: unknown, form: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const to = readPlace(form.get("to"));
    const learners = ids.safeParse(form.getAll("learner").map(String));
    if (!to || !learners.success) throw new ActionError("placeNothing");
    const db = await owner("classes:manage");
    if (to === "none") await place(db, learners.data);
    else if ("class" in to) await place(db, learners.data, to.class);
    else await giveTo(db, to.teacher, learners.data);
    revalidatePath("/", "layout");
  });
}

const newLearner = z.object({
  full_name: z.string().trim().min(2).max(120),
  consent: z.literal("on").optional(),
});

/** Owner: a new learner with no school or class yet; the login is shown once. */
export async function addLearner(
  _p: unknown,
  form: FormData,
): Promise<ActionResult<{ username: string; pin: string }>> {
  return runAction(async () => {
    const input = newLearner.parse(Object.fromEntries(form.entries()));
    const db = await owner("users:create");
    const made = await provisionStudent(db, {
      schoolId: await generalSchoolId(createAdminClient()),
      schoolCode: "ST",
      fullName: input.full_name,
      consent: input.consent === "on",
      studentRoleId: await roleIdByKey(db, STUDENT_ROLE_KEY),
    });
    revalidatePath("/[locale]/owner/learners", "page");
    return { username: made.username, pin: made.pin };
  });
}
