import "server-only";
import { allDepartments } from "@/features/departments/states";
import { myClasses, roster } from "@/features/learning/teacher/queries";
import { lessonOf, type LessonSource, lessonTitle } from "@/features/units/lessons";
import { courseLabel } from "@/features/units/recommended";
import { LEVELS } from "@/features/units/schema";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

/** A lesson (or a one-piece unit) as the picker lists it: short keys, there are many. */
export interface PickLesson {
  id: string;
  /** Course (strand), level, unit number and the unit's name. */
  s: string;
  l: string;
  u: number;
  ut: string;
  /** Lesson number in its unit (0 = a whole unit, 99 = the unit test) and its name. */
  n: number;
  t: string;
}
export interface PickClass {
  id: string;
  code: string;
  students: { id: string; name: string }[];
}

type Row = {
  id: string;
  strand: string;
  level: string;
  unit: number;
  title: string;
} & LessonSource;

/**
 * Every lesson a member of staff can give, in course order. The page that calls this has
 * checked the right to set lessons, so the server reads the units for them (they hold keys).
 */
export async function pickLessons(locale: string) {
  const strands = [
    ...new Set(allDepartments().flatMap((d) => d.strands ?? (d.strand ? [d.strand] : []))),
  ];
  const admin = createAdminClient();
  const rows: Row[] = [];
  // The API returns at most 1,000 rows at a time.
  for (let from = 0; from < 6000; from += 1000) {
    const { data } = await admin
      .from("course_units")
      .select(
        "id, strand, level, unit, title, part_of:content->part_of, phonics:content->phonics, step:content->step, topic:content->>topic",
      )
      .eq("status", "active")
      .in("strand", strands)
      .order("id")
      .range(from, from + 999);
    rows.push(...((data ?? []) as unknown as Row[]));
    if ((data ?? []).length < 1000) break;
  }
  const level = (l: string) => LEVELS.indexOf(l as (typeof LEVELS)[number]);
  const lessons: PickLesson[] = rows
    .sort((a, b) => level(a.level) - level(b.level) || a.unit - b.unit)
    .map((r) => {
      const of = lessonOf(r);
      return {
        id: r.id,
        s: r.strand,
        l: r.level,
        u: of ? of.unit : r.unit,
        ut: of ? (of.title ?? "") : r.title,
        n: of ? (of.test ? 99 : of.lesson) : 0,
        t: of ? lessonTitle(r.title) : "",
      };
    });
  const used = strands.filter((s) => lessons.some((x) => x.s === s));
  const courses = await Promise.all(
    used.map(async (s) => ({ strand: s, name: await courseLabel(s, null, locale) })),
  );
  return { lessons, courses };
}

/** The classes where this person may set work, each with its students. */
export async function pickClasses(actor: Actor): Promise<PickClass[]> {
  const classes = await myClasses(actor, "lessons:assign");
  return Promise.all(
    classes.map(async (c) => ({
      id: c.id,
      code: c.code,
      students: (await roster(c.id)).map((s) => ({ id: s.id, name: s.name })),
    })),
  );
}
