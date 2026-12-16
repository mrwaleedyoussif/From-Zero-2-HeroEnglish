import "server-only";
import { createClient } from "@/lib/supabase/server";
import { levelLabel } from "./levels";
import { taskById } from "./tasks";

export interface CorrectionRequest {
  id: string;
  status: "requested" | "approved" | "marked" | "declined";
  learner: string;
  email: string;
  task: string;
  level: string;
  prompt: string;
  answer: string;
  price: number | null;
  requestedAt: string | null;
  total: number | null;
}

/**
 * Writing corrections for the Owner: everything waiting (asked, or approved but not yet
 * corrected), then the last 20 decided. Row security shows them only to billing managers.
 */
export async function correctionRequests(): Promise<{
  waiting: CorrectionRequest[];
  recent: CorrectionRequest[];
}> {
  const db = await createClient();
  const columns =
    "id, status, task_id, answer, price, requested_at, marks, profiles!placement_task_answers_user_id_fkey(full_name, email)";
  const [open, done] = await Promise.all([
    db
      .from("placement_task_answers")
      .select(columns)
      .eq("kind", "writing")
      .in("status", ["requested", "approved"])
      .order("requested_at")
      .limit(200),
    db
      .from("placement_task_answers")
      .select(columns)
      .eq("kind", "writing")
      .in("status", ["marked", "declined"])
      .order("decided_at", { ascending: false })
      .limit(20),
  ]);
  const view = (rows: typeof open.data): CorrectionRequest[] =>
    (rows ?? []).map((r) => {
      const task = taskById(r.task_id);
      const marks = r.marks as { total?: number } | null;
      return {
        id: r.id,
        status: r.status as CorrectionRequest["status"],
        learner: r.profiles?.full_name ?? "",
        email: r.profiles?.email ?? "",
        task: task?.title ?? r.task_id,
        level: task ? levelLabel(task.level) : "",
        prompt: task?.prompt ?? "",
        answer: r.answer,
        price: r.price === null ? null : Number(r.price),
        requestedAt: r.requested_at,
        total: marks?.total ?? null,
      };
    });
  return { waiting: view(open.data), recent: view(done.data) };
}
