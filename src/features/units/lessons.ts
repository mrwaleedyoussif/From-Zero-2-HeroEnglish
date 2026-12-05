/**
 * Units and their lessons. Some courses come as lessons that belong to a unit (the Pathway
 * books, Phonics, STEP): the list shows each unit with its lessons under it. A unit that is
 * one piece (Listening and Speaking, Shadowing) shows its parts as its lessons instead.
 */
export interface LessonOf {
  /** The unit this lesson belongs to, unique inside a course level. */
  key: string;
  /** The book's own level (Pathway 1–12), where it has one. */
  level?: number;
  unit: number;
  title?: string;
  /** The lesson's number in its unit. */
  lesson: number;
  /** The unit test or unit review, which closes the unit. */
  test: boolean;
}

export interface LessonSource {
  part_of?: { level?: number; unit: number; title?: string; lesson: number } | null;
  phonics?: { level: number; unit: number; lesson: number } | null;
  step?: { unit: number; lesson: string } | null;
  topic?: string | null;
}

/** Which unit a saved lesson belongs to, from what its file says about itself. */
export function lessonOf(row: LessonSource): LessonOf | null {
  const p = row.part_of;
  if (p)
    return {
      key: `L${p.level ?? 0}-U${p.unit}`,
      level: p.level,
      unit: p.unit,
      title: p.title,
      lesson: p.lesson,
      test: p.lesson >= 6,
    };
  if (row.phonics)
    return {
      key: `L${row.phonics.level}-U${row.phonics.unit}`,
      level: row.phonics.level,
      unit: row.phonics.unit,
      title: /Unit \d+: (.+)$/.exec(row.topic ?? "")?.[1],
      lesson: row.phonics.lesson,
      test: row.phonics.lesson >= 6,
    };
  if (row.step) {
    const review = row.step.lesson === "UR";
    return {
      key: `U${row.step.unit}`,
      unit: row.step.unit,
      lesson: review ? 99 : Number(row.step.lesson.split(".")[1] ?? 0),
      test: review,
    };
  }
  return null;
}

/** A lesson's name without the unit it repeats ("U1 · 2. Decode It" → "Decode It"). */
export const lessonTitle = (title: string) =>
  title.replace(/^U\d+ · (\d+\. )?/, "").replace(/^Unit \d+ Test: .+$/, "");

/** The parts of a one-piece unit, in the order its page shows them. */
export const PARTS = [
  "words",
  "hook",
  "script",
  "listening",
  "speaking",
  "shadow",
  "passage",
  "questions",
  "context",
  "grammar",
  "practice",
  "skill",
  "task",
] as const;
export type Part = (typeof PARTS)[number];

/** What to read from a unit document to know which parts it has (one value per part). */
export const PART_COLUMNS =
  "words:content->vocabulary->0->>id, hook:content->hook->question->>en, script:content->script->>id, listening:content->listening->0->>id, speaking:content->speaking_task->prompt->>en, shadow:content->model_text->>id, passage:content->passage->>id, questions:content->comprehension->0->>id, context:content->context_text->>id, grammar:content->grammar_lesson->rule->>en, practice:content->practice->0->>id, skill:content->writing_skill->name->>en, task:content->writing_task->prompt->>en";

export const partsOf = (row: Partial<Record<Part, string | null>>): Part[] =>
  PARTS.filter((p) => !!row[p]);

export interface Grouped<T> {
  key: string;
  of: LessonOf;
  lessons: T[];
}

/** Lessons gathered under their units, units in course order; other cards stay single. */
export function groupLessons<T extends { lessonOf: LessonOf | null }>(
  cards: readonly T[],
): (T | Grouped<T>)[] {
  const out: (T | Grouped<T>)[] = [];
  const groups = new Map<string, Grouped<T>>();
  for (const card of cards) {
    if (!card.lessonOf) {
      out.push(card);
      continue;
    }
    let g = groups.get(card.lessonOf.key);
    if (!g) {
      g = { key: card.lessonOf.key, of: card.lessonOf, lessons: [] };
      groups.set(g.key, g);
      out.push(g);
    }
    g.lessons.push(card);
  }
  return out;
}

/** A unit as the list reads it: its place, its name, and what tells its lessons or parts. */
export type UnitRow = {
  id: string;
  level: string;
  unit: number;
  title: string;
  title_ar: string | null;
} & LessonSource &
  Partial<Record<Part, string | null>>;
