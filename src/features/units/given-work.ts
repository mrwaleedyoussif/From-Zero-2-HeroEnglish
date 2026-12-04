import "server-only";
import { myClasses } from "@/features/learning/teacher/queries";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { courseLabel } from "./recommended";

export interface GivenWork {
  kind: "lesson" | "unit" | "skill";
  title: string;
  required: boolean;
  due: string | null;
  done: boolean;
  at: string;
}

/** The student's classes where this member of staff may set work, current year only. */
export async function classesForStudent(actor: Actor, studentId: string) {
  const db = await createClient();
  const [classes, { data: enrolled }] = await Promise.all([
    myClasses(actor, "lessons:assign"),
    db.from("enrolments").select("class_id").eq("student_id", studentId).eq("status", "active"),
  ]);
  const mine = new Set((enrolled ?? []).map((e) => e.class_id));
  return classes.filter((c) => mine.has(c.id));
}

/**
 * Everything given to one student: lessons set, units and departments recommended or
 * assigned, newest first. Read with the teacher's own rights (row security).
 */
export async function givenWork(studentId: string, locale: string): Promise<GivenWork[]> {
  const db = await createClient();
  const [{ data: lessons }, { data: units }, { data: courses }, { data: done }] = await Promise.all(
    [
      db
        .from("assignment_progress")
        .select("status, assignments(due_at, required, created_at, lessons(title_en, title_ar))")
        .eq("student_id", studentId)
        .limit(50),
      db
        .from("unit_recommendations")
        .select("unit_id, required, due_on, created_at")
        .eq("student_id", studentId)
        .limit(50),
      db
        .from("course_recommendations")
        .select("strand, level, required, due_on, created_at")
        .eq("student_id", studentId)
        .limit(30),
      db
        .from("course_unit_progress")
        .select("unit_id")
        .eq("student_id", studentId)
        .not("completed_at", "is", null)
        .limit(1000),
    ],
  );
  const finished = new Set((done ?? []).map((d) => d.unit_id));
  const ids = (units ?? []).map((u) => u.unit_id);
  const { data: titles } = ids.length
    ? await createAdminClient().from("course_units").select("id, title").in("id", ids)
    : { data: [] };
  const name = new Map((titles ?? []).map((u) => [u.id, u.title]));
  const out: GivenWork[] = [];
  for (const l of lessons ?? []) {
    const a = l.assignments;
    if (!a) continue;
    const title = (locale === "ar" ? a.lessons?.title_ar : a.lessons?.title_en) ?? "";
    out.push({
      kind: "lesson",
      title,
      required: a.required,
      due: a.due_at?.slice(0, 10) ?? null,
      done: l.status === "done",
      at: a.created_at,
    });
  }
  for (const u of units ?? [])
    out.push({
      kind: "unit",
      title: name.get(u.unit_id) ?? u.unit_id,
      required: u.required,
      due: u.due_on,
      done: finished.has(u.unit_id),
      at: u.created_at,
    });
  for (const c of courses ?? [])
    out.push({
      kind: "skill",
      title: await courseLabel(c.strand, c.level, locale),
      required: c.required,
      due: c.due_on,
      done: false,
      at: c.created_at,
    });
  return out.sort((a, b) => b.at.localeCompare(a.at));
}
