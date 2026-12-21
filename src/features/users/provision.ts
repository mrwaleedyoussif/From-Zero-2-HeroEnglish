import "server-only";
import { ActionError, check } from "@/lib/action-result";
import type { Scope } from "@/lib/auth/engine";
import { pinPassword } from "@/lib/auth/pin-password";
import {
  generatePassword,
  generatePin,
  isAppStudentEmail,
  isStudentEmail,
  studentEmail,
} from "@/lib/auth/student-identity";
import { createAdminClient } from "@/lib/supabase/admin";
import { pickUsername } from "./pick-username";
import { assertSchoolEmail } from "./school-email-check";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

/**
 * Account creation. The admin client is used ONLY for Supabase Auth users; every app row
 * (profile, enrolment, role) is written with the caller's own client so RLS re-checks it.
 * If the app rows fail, the auth user is deleted again.
 */
export async function withAuthUser<T>(
  create: () => Promise<{ id: string }>,
  rest: (id: string) => Promise<T>,
): Promise<T> {
  const { id } = await create();
  try {
    return await rest(id);
  } catch (e) {
    await createAdminClient().auth.admin.deleteUser(id);
    throw e;
  }
}

export function authError(error: { code?: string; status?: number } | null): never {
  throw new ActionError(
    error?.code === "email_exists" || error?.status === 422 ? "duplicate" : "failed",
  );
}

export async function grantRole(
  db: Db,
  userId: string,
  roleId: string,
  scope: Scope,
  isStaff: boolean,
) {
  if (scope.type === "class" && isStaff && scope.id) {
    // Teaching a class = class-scoped role + teaching assignment, in one transaction.
    check(await db.rpc("assign_class", { p_user: userId, p_class: scope.id, p_role: roleId }));
    return;
  }
  check(
    await db
      .from("user_roles")
      .insert({ user_id: userId, role_id: roleId, scope_type: scope.type, scope_id: scope.id }),
  );
}

export async function roleIdByKey(db: Db, key: string): Promise<string> {
  const { data } = await db
    .from("roles")
    .select("id")
    .eq("key", key)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new ActionError("unknownRole");
  return data.id;
}

export interface NewStudent {
  /** null: platform staff without a school. */
  schoolId: string | null;
  schoolCode: string;
  classId?: string;
  fullName: string;
  /** Given = the older style (school code + username + PIN). Left out = the app makes a
   *  unique username and password, and the student signs in without a school code. */
  username?: string;
  consent: boolean;
  studentRoleId: string;
  locale?: "en" | "ar";
  /** A member of staff without an email: the same sign-in (school code, username, PIN). */
  staffScope?: Scope;
}

export async function provisionStudent(
  db: Db,
  s: NewStudent,
): Promise<{ id: string; username: string; pin: string }> {
  // Staff without an email can't belong to a school that asks for its own address.
  if (s.staffScope) await assertSchoolEmail(db, s.schoolId, null);
  const made = !s.username;
  const pin = made ? generatePassword() : generatePin();
  const admin = createAdminClient();
  let username = s.username ?? (await pickUsername(s.fullName, s.schoolCode, 0));
  let signIn = "";
  const id = await withAuthUser(
    async () => {
      // A made-up username may already be taken: try a few more before giving up.
      for (let tries = 0; ; tries++) {
        const email = studentEmail(made ? undefined : s.schoolCode, username);
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password: pinPassword(email, pin),
          email_confirm: true,
          user_metadata: { full_name: s.fullName },
        });
        if (data.user && !error) {
          signIn = email;
          return { id: data.user.id };
        }
        if (!made || tries >= 8 || error?.code !== "email_exists") authError(error);
        username = await pickUsername(s.fullName, s.schoolCode, tries + 1);
      }
    },
    async (uid) => {
      check(
        await db.from("profiles").insert({
          id: uid,
          school_id: s.schoolId,
          kind: s.staffScope ? "staff" : "student",
          username,
          // App-made accounts keep their sign-in email, so pages can tell the two styles apart.
          email: made ? signIn : null,
          full_name: s.fullName,
          locale: s.locale ?? "ar",
          consent: s.consent,
          consent_at: s.consent ? new Date().toISOString() : null,
        }),
      );
      if (s.classId && s.schoolId) {
        const { data: cls } = await db
          .from("classes")
          .select("year_id")
          .eq("id", s.classId)
          .single();
        if (!cls) throw new ActionError("unknownClass");
        check(
          await db.from("enrolments").insert({
            student_id: uid,
            class_id: s.classId,
            year_id: cls.year_id,
            school_id: s.schoolId,
          }),
        );
      }
      await grantRole(
        db,
        uid,
        s.studentRoleId,
        s.staffScope ?? { type: "self", id: null },
        !!s.staffScope,
      );
      return uid;
    },
  );
  return { id, username, pin };
}

/**
 * New PIN (older accounts) or password (accounts with an app-made username), for student
 * sign-in identities only. The check is on the auth account itself (not
 * the editable profile row), so a PIN can never become the password of a staff email.
 */
export async function setPin(userId: string): Promise<{ pin: string; withCode: boolean }> {
  const admin = createAdminClient();
  const { data: existing } = await admin.auth.admin.getUserById(userId);
  const email = existing.user?.email ?? "";
  if (!isStudentEmail(email)) throw new ActionError("studentsOnly");
  const withCode = !isAppStudentEmail(email);
  const pin = withCode ? generatePin() : generatePassword();
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password: pinPassword(email, pin),
  });
  if (error) throw new ActionError("failed");
  return { pin, withCode };
}

export { type NewStaff, provisionStaff } from "./provision-staff";
