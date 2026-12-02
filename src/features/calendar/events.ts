import "server-only";
import { courseLabel } from "@/features/units/recommended";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { appTimeZone, dayStart } from "@/lib/time";
import { dayIn } from "./month";

export interface CalendarEvent {
  /** "YYYY-MM-DD". */
  day: string;
  kind: "unit" | "course" | "lesson";
  title: string;
  href: string;
  /** Learners: whether it is finished. */
  done?: boolean;
  /** Staff: the class it was set for, and how many students. */
  classCode?: string;
  students?: number;
}

const LIMIT = 2000;
const nextDay = (day: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Titles of units by id: the units table holds answer keys, so the server reads for everyone. */
async function unitTitles(ids: string[]) {
  if (ids.length === 0) return new Map<string, { title: string; strand: string }>();
  const { data } = await createAdminClient()
    .from("course_units")
    .select("id, title, strand")
    .in("id", [...new Set(ids)].slice(0, 500))
    .eq("status", "active");
  return new Map((data ?? []).map((u) => [u.id, { title: u.title, strand: u.strand }]));
}

/**
 * A learner's own tasks between two days: units and courses a teacher recommended with a date,
 * and lessons set with a due date. Read with the learner's own rights.
 */
export async function learnerEvents(
  actor: Actor,
  from: string,
  to: string,
  locale: string,
): Promise<CalendarEvent[]> {
  const db = await createClient();
  const me = actor.effective.id;
  const [units, courses, lessons, done] = await Promise.all([
    db
      .from("unit_recommendations")
      .select("unit_id, due_on")
      .eq("student_id", me)
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(LIMIT),
    db
      .from("course_recommendations")
      .select("strand, level, due_on")
      .eq("student_id", me)
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(LIMIT),
    db
      .from("assignment_progress")
      .select("status, assignments!inner(due_at, lessons(title_en, title_ar))")
      .eq("student_id", me)
      .gte("assignments.due_at", dayStart(from))
      .lt("assignments.due_at", dayStart(nextDay(to)))
      .limit(LIMIT),
    db
      .from("course_unit_progress")
      .select("unit_id")
      .eq("student_id", me)
      .not("completed_at", "is", null)
      .limit(LIMIT),
  ]);
  // A date column that is not there yet (before its migration) reads as "nothing dated".
  const titles = await unitTitles((units.data ?? []).map((r) => r.unit_id));
  const finished = new Set((done.data ?? []).map((d) => d.unit_id));
  const zone = appTimeZone();
  const out: CalendarEvent[] = [];
  for (const r of units.data ?? []) {
    const unit = titles.get(r.unit_id);
    if (unit && r.due_on)
      out.push({
        day: r.due_on,
        kind: "unit",
        title: unit.title,
        href: `/student/units/${unit.strand}/${r.unit_id}`,
        done: finished.has(r.unit_id),
      });
  }
  for (const r of courses.data ?? [])
    if (r.due_on)
      out.push({
        day: r.due_on,
        kind: "course",
        title: await courseLabel(r.strand, r.level, locale),
        href: `/student/units/${r.strand}`,
      });
  for (const r of lessons.data ?? []) {
    const a = r.assignments;
    if (!a?.due_at) continue;
    out.push({
      day: dayIn(zone, a.due_at),
      kind: "lesson",
      title: (locale === "ar" ? a.lessons?.title_ar : a.lessons?.title_en) ?? "",
      href: "/student/lessons",
      done: r.status === "done",
    });
  }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
}

/**
 * What staff set for their students between two days, as far as this person may see (their
 * own classes for a teacher, the school for its leaders, everything for the Owner): one line
 * for each unit, course or lesson per class and day, with the number of students.
 */
export async function staffEvents(
  from: string,
  to: string,
  locale: string,
): Promise<CalendarEvent[]> {
  const db = await createClient();
  const [units, courses, lessons] = await Promise.all([
    db
      .from("unit_recommendations")
      .select("unit_id, due_on, classes(code)")
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(LIMIT),
    db
      .from("course_recommendations")
      .select("strand, level, due_on, classes(code)")
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(LIMIT),
    db
      .from("assignments")
      .select("due_at, classes(code), lessons(title_en, title_ar), assignment_progress(count)")
      .gte("due_at", dayStart(from))
      .lt("due_at", dayStart(nextDay(to)))
      .limit(LIMIT),
  ]);
  const titles = await unitTitles((units.data ?? []).map((r) => r.unit_id));
  const zone = appTimeZone();
  const lines = new Map<string, CalendarEvent>();
  const add = (e: CalendarEvent) => {
    const key = `${e.day}|${e.kind}|${e.href}|${e.title}|${e.classCode ?? ""}`;
    const had = lines.get(key);
    if (had) had.students = (had.students ?? 0) + (e.students ?? 0);
    else lines.set(key, e);
  };
  for (const r of units.data ?? []) {
    const unit = titles.get(r.unit_id);
    if (unit && r.due_on)
      add({
        day: r.due_on,
        kind: "unit",
        title: unit.title,
        href: `/student/units/${unit.strand}/${r.unit_id}`,
        classCode: r.classes?.code,
        students: 1,
      });
  }
  for (const r of courses.data ?? [])
    if (r.due_on)
      add({
        day: r.due_on,
        kind: "course",
        title: await courseLabel(r.strand, r.level, locale),
        href: `/student/units/${r.strand}`,
        classCode: r.classes?.code,
        students: 1,
      });
  for (const r of lessons.data ?? [])
    if (r.due_at)
      add({
        day: dayIn(zone, r.due_at),
        kind: "lesson",
        title: (locale === "ar" ? r.lessons?.title_ar : r.lessons?.title_en) ?? "",
        href: "/teacher/assignments",
        classCode: r.classes?.code,
        students: r.assignment_progress[0]?.count ?? 0,
      });
  return [...lines.values()].sort(
    (a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title),
  );
}
