import "server-only";
import { departmentOfStrand, picksUnit, showsUnit } from "@/features/departments/content-limit";
import { allDepartments, contentLimit } from "@/features/departments/states";
import { canSomewhere } from "@/lib/auth/can";
import { isMapStrand, mayOpenStrand } from "./access";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { WritingFeedback } from "./writing-feedback";
import { isVisible } from "@/lib/visibility/server";
import { type LessonOf, lessonOf, type Part, PART_COLUMNS, partsOf, type UnitRow } from "./lessons";
import { openUnits } from "./order";
import { unitsTop } from "@/features/age-groups/cap";
import type { Group } from "@/features/age-groups/groups";
import { awaitsApproval } from "@/features/free-placement/approval";
import { placedLevel } from "./placed-level";
import { type Level, LEVELS, type Unit, unitSchema } from "./schema";

export interface UnitCard {
  id: string;
  level: Level;
  unit: number;
  title: string;
  title_ar: string | null;
  correct: number;
  total: number;
  done: boolean;
  /** Not open yet: the learner finishes the unit before it first (see order.ts). */
  locked: boolean;
  /** Recommended to this learner by a teacher. */
  recommended: boolean;
  /** Picked out for this learner (their own list of content): open whatever the order. */
  chosen: boolean;
  /** The unit this lesson belongs to (Pathway, Phonics, STEP), or null for a whole unit. */
  lessonOf: LessonOf | null;
  /** A whole unit's parts (words, listening, speaking …), shown as its lessons. */
  parts: Part[];
}

/** A strand's units in course order, with the learner's progress on each (staff: one stage's). */
export async function strandUnits(
  actor: Actor,
  strand: string,
  stage?: Group,
): Promise<UnitCard[]> {
  const admin = createAdminClient();
  const [{ data: units }, { data: progress }, { data: recs }, { data: courses }] =
    await Promise.all([
      admin
        .from("course_units")
        .select(
          `id, level, unit, title, title_ar, part_of:content->part_of, phonics:content->phonics, step:content->step, topic:content->>topic, ${PART_COLUMNS}`,
        )
        .eq("strand", strand)
        .eq("status", "active")
        .limit(1000),
      admin
        .from("course_unit_progress")
        .select("unit_id, correct, total, completed_at")
        .eq("student_id", actor.effective.id)
        .limit(1000),
      admin
        .from("unit_recommendations")
        .select("unit_id")
        .eq("student_id", actor.effective.id)
        .limit(1000),
      admin
        .from("course_recommendations")
        .select("level")
        .eq("student_id", actor.effective.id)
        .eq("strand", strand)
        .not("level", "is", null)
        .limit(20),
    ]);
  // A unit the teacher recommended, or any unit of a recommended level, is open at once.
  const levels = new Set((courses ?? []).map((c) => c.level));
  const picked = new Set((recs ?? []).map((r) => r.unit_id));
  // A student limited to chosen content sees only that; what was chosen for them is open.
  const limit = await contentLimit(actor.effective.id);
  const dept = departmentOfStrand(allDepartments(), strand)?.key ?? "";
  const mine = new Map((progress ?? []).map((p) => [p.unit_id, p]));
  const order = (l: string) => LEVELS.indexOf(l as Level);
  // General English shows the learner's group's levels (see age-groups).
  const top = await unitsTop(actor, strand, stage);
  const cards = ((units ?? []) as unknown as UnitRow[])
    .filter((u) => showsUnit(limit, dept, u))
    .map((u) => ({
      lessonOf: lessonOf(u),
      parts: partsOf(u),
      id: u.id,
      level: u.level as Level,
      unit: u.unit,
      title: u.title,
      title_ar: u.title_ar,
      correct: mine.get(u.id)?.correct ?? 0,
      total: mine.get(u.id)?.total ?? 0,
      done: !!mine.get(u.id)?.completed_at,
      locked: false,
      recommended: picked.has(u.id) || levels.has(u.level),
      chosen: picksUnit(limit, dept, u),
    }))
    // Above the group's levels only what a teacher recommended or the Owner picked shows.
    .filter((c) => !top || order(c.level) <= order(top) || c.recommended || c.chosen)
    .sort((a, b) => order(a.level) - order(b.level) || a.unit - b.unit);
  // Nothing opens until the Owner approves a new learner after their placement test.
  if (await awaitsApproval(actor)) return cards.map((c) => ({ ...c, locked: true }));
  // MAP practice is chosen by grade and RIT band, not walked through in order.
  if (isMapStrand(strand) || !(await stepByStep(actor))) return cards;
  const open = openUnits(cards, await placedLevel(actor.effective.id));
  return cards.map((c) => ({ ...c, locked: !open.has(c.id) && !c.recommended && !c.chosen }));
}

/** Learners go unit by unit (the Owner can switch this off: feature.unitOrder); staff never. */
async function stepByStep(actor: Actor): Promise<boolean> {
  if (await canSomewhere(actor, "content:view")) return false;
  return isVisible(actor, "feature.unitOrder");
}

/** What the learner has done on one question so far. */
export interface Answered {
  choice: string;
  correct: boolean | null;
  tries: number;
  /** Whether the first try was right (what the score counts). */
  first: boolean;
  /** Speech checks only: the best score so far (0–100). */
  score?: number;
  /** The writing task only: the feedback last given. */
  detail?: WritingFeedback;
}

export async function loadUnit(
  actor: Actor,
  unitId: string,
): Promise<{
  unit: Unit;
  answers: Record<string, Answered>;
  writing: string;
  /** Recorded audio by item id, where the Owner has put "<id>.mp3" in Drive 02_Media. */
  audio: Record<string, string>;
  /** Pictures by item id, from "<id>.jpg" (or png, webp) in the same Drive folder. */
  images: Record<string, string>;
} | null> {
  if (!/^[A-Z0-9-]{3,40}$/.test(unitId)) return null;
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("course_units")
    .select("content, strand, status")
    .eq("id", unitId)
    .maybeSingle();
  if (!row || row.status !== "active" || !(await mayOpenStrand(actor, row.strand))) return null;
  // A unit the learner has not reached yet cannot be opened, nor answered (actions load it too).
  const card = (await strandUnits(actor, row.strand)).find((u) => u.id === unitId);
  if (!card || card.locked) return null;
  const unit = unitSchema.safeParse(row.content);
  if (!unit.success) return null;
  const { data: progress } = await admin
    .from("course_unit_progress")
    .select("answers, writing")
    .eq("student_id", actor.effective.id)
    .eq("unit_id", unitId)
    .maybeSingle();
  // Items named after the unit ("<unit id>-…"), and recordings a quiz names by track code.
  const tracks = unit.data.quiz.flatMap((g) => (g.track ? [`${g.track}.mp3`] : []));
  const [{ data: own }, { data: named_ }] = await Promise.all([
    admin
      .from("media_assets")
      .select("id, file_name, mime_type")
      .like("file_name", `${unitId}-%`)
      .eq("status", "active")
      .limit(400),
    tracks.length
      ? admin
          .from("media_assets")
          .select("id, file_name, mime_type")
          .in("file_name", tracks)
          .eq("status", "active")
      : Promise.resolve({ data: [] }),
  ]);
  const media = [...(own ?? []), ...(named_ ?? [])];
  const named = (picture: boolean) =>
    Object.fromEntries(
      (media ?? [])
        .filter((m) => !m.file_name.endsWith(".none.txt"))
        .filter((m) => (m.mime_type ?? "").startsWith("image/") === picture)
        .map((m) => [m.file_name.replace(/\.[a-z0-9]+$/i, ""), `/api/media/${m.id}`]),
    );
  return {
    unit: unit.data,
    audio: named(false),
    images: named(true),
    answers: (progress?.answers ?? {}) as unknown as Record<string, Answered>,
    writing: progress?.writing ?? "",
  };
}
