import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const day = (d: Date) => d.toISOString().slice(0, 10);

/**
 * "Due soon" reminders for units and departments a teacher ASSIGNED (required, with a date):
 * once per learner per piece of work, when it is due today or tomorrow and, for a unit, not
 * finished. Returns how many were sent.
 */
export async function notifyWorkDue(admin: Admin, now: Date): Promise<number> {
  const from = day(now);
  const to = day(new Date(now.getTime() + 36 * 3_600_000));
  const [{ data: units, error: e1 }, { data: courses, error: e2 }] = await Promise.all([
    admin
      .from("unit_recommendations")
      .select("id, unit_id, student_id, school_id, due_on, course_units(title, strand)")
      .eq("required", true)
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(1000),
    admin
      .from("course_recommendations")
      .select("id, strand, level, student_id, school_id, due_on")
      .eq("required", true)
      .gte("due_on", from)
      .lte("due_on", to)
      .limit(1000),
  ]);
  if (e1 || e2) throw new Error(`work due: ${(e1 ?? e2)?.message}`);
  const all = [
    ...(units ?? []).map((u) => ({
      rec: u.id,
      student: u.student_id,
      school: u.school_id,
      due: u.due_on,
      unit: u.unit_id,
      title: u.course_units?.title ?? u.unit_id,
      href: `/student/units/${u.course_units?.strand ?? ""}/${u.unit_id}`,
    })),
    ...(courses ?? []).map((c) => ({
      rec: c.id,
      student: c.student_id,
      school: c.school_id,
      due: c.due_on,
      unit: null,
      title: c.level ? `${c.strand} · ${c.level}` : c.strand,
      href: `/student/units/${c.strand}`,
    })),
  ];
  if (all.length === 0) return 0;
  const [{ data: reminded }, { data: done }] = await Promise.all([
    admin
      .from("notifications")
      .select("params")
      .eq("kind", "work_due")
      .in(
        "params->>rec",
        all.map((w) => w.rec),
      ),
    admin
      .from("course_unit_progress")
      .select("unit_id, student_id")
      .in("student_id", [...new Set(all.map((w) => w.student))])
      .not("completed_at", "is", null)
      .limit(5000),
  ]);
  const sent = new Set((reminded ?? []).map((n) => (n.params as { rec?: string } | null)?.rec));
  const finished = new Set((done ?? []).map((d) => `${d.student_id}:${d.unit_id}`));
  const rows = all
    .filter((w) => !sent.has(w.rec) && !(w.unit && finished.has(`${w.student}:${w.unit}`)))
    .map((w) => ({
      user_id: w.student,
      school_id: w.school,
      kind: "work_due",
      params: { rec: w.rec, unit: w.title, due: w.due },
      href: w.href,
    }));
  if (rows.length === 0) return 0;
  const { error } = await admin.from("notifications").insert(rows);
  if (error) throw new Error(`work due: ${error.message}`);
  return rows.length;
}
