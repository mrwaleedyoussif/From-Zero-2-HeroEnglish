import "server-only";
import type { Actor } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { finishedSitting, type Sitting } from "./attempts";
import type { TaskMarks } from "./task-ai";
import { allTasks, pickTask, type Task, type TaskKind } from "./tasks";

export type TaskStatus = "submitted" | "requested" | "approved" | "marked" | "declined";

export interface TaskAnswer {
  id: string;
  kind: TaskKind;
  taskId: string;
  answer: string;
  stats: Record<string, number>;
  status: TaskStatus;
  price: number | null;
  marks: TaskMarks | null;
  tries: number;
  requestedAt: string | null;
}

const COLUMNS = "id, kind, task_id, answer, stats, status, price, marks, tries, requested_at";

interface Row {
  id: string;
  kind: string;
  task_id: string;
  answer: string;
  stats: unknown;
  status: string;
  price: number | null;
  marks: unknown;
  tries: number;
  requested_at: string | null;
}
export const toAnswer = (r: Row): TaskAnswer => ({
  id: r.id,
  kind: r.kind as TaskKind,
  taskId: r.task_id,
  answer: r.answer,
  stats: (r.stats ?? {}) as Record<string, number>,
  status: r.status as TaskStatus,
  price: r.price === null ? null : Number(r.price),
  marks: (r.marks ?? null) as TaskMarks | null,
  tries: r.tries,
  requestedAt: r.requested_at,
});

/**
 * A finished sitting of this learner (signed in as themselves, not viewing as someone else),
 * with the task of each kind it gets. Null for anyone else holding the result link.
 */
export async function ownSitting(
  actor: Actor | null,
  attempt: string,
): Promise<{ sitting: Sitting; tasks: Record<TaskKind, Task | null> } | null> {
  if (!actor || actor.viewAs) return null;
  const { data } = await createAdminClient()
    .from("free_placement_attempts")
    .select("id")
    .eq("id", attempt)
    .eq("user_id", actor.real.id)
    .not("finished_at", "is", null)
    .maybeSingle();
  if (!data) return null;
  const sitting = await finishedSitting(attempt);
  if (!sitting?.result) return null;
  const level = sitting.result.level;
  return {
    sitting,
    tasks: {
      writing: pickTask(allTasks(), "writing", level, sitting.age, sitting.id),
      speaking: pickTask(allTasks(), "speaking", level, sitting.age, sitting.id),
    },
  };
}

/** The learner's answers to a sitting's tasks, by kind. */
export async function answersOf(attempt: string): Promise<Partial<Record<TaskKind, TaskAnswer>>> {
  const { data, error } = await createAdminClient()
    .from("placement_task_answers")
    .select(COLUMNS)
    .eq("attempt_id", attempt);
  if (error) return {};
  return Object.fromEntries((data ?? []).map((r) => [r.kind, toAnswer(r)]));
}

/** What a writing correction costs (US dollars), as the Owner set it. */
export async function writingPrice(): Promise<number> {
  const { data } = await createAdminClient()
    .from("free_placement_settings")
    .select("writing_price")
    .maybeSingle();
  return data ? Number(data.writing_price) : 5;
}

/** Whether the tasks' table exists yet (before the migration the result page shows no tasks). */
export async function tasksReady(): Promise<boolean> {
  const { error } = await createAdminClient()
    .from("placement_task_answers")
    .select("id", { head: true, count: "exact" })
    .limit(1);
  return !error;
}
