import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { levelLabel, startLabel } from "./levels";

export interface ApprovalRow {
  id: string;
  name: string;
  email: string;
  /** "Pre-A1", "A2+": the placement result; null before any test. */
  current: string | null;
  /** The course level they start at. */
  start: string | null;
  /** The free test's sitting, for the link to its result. */
  sitting: string | null;
  /** When they took the test (waiting) or were approved (recent). */
  at: string | null;
}

interface Person {
  id: string;
  full_name: string;
  email: string | null;
}

/** The newest placement result of each person: the free test or the in-app test. */
async function levelsOf(ids: string[]) {
  const found = new Map<string, Omit<ApprovalRow, "id" | "name" | "email">>();
  if (!ids.length) return found;
  const admin = createAdminClient();
  const [{ data: tests }, { data: app }] = await Promise.all([
    admin
      .from("free_placement_attempts")
      .select("id, user_id, level, finished_at")
      .in("user_id", ids)
      .not("finished_at", "is", null)
      .not("level", "is", null)
      .order("finished_at", { ascending: false })
      .limit(1000),
    admin
      .from("ability_estimates")
      .select("student_id, cefr, measured_at")
      .in("student_id", ids)
      .is("skill_id", null)
      .order("measured_at", { ascending: false })
      .limit(1000),
  ]);
  for (const r of app ?? [])
    if (!found.has(r.student_id) && r.cefr)
      found.set(r.student_id, {
        current: r.cefr,
        start: r.cefr === "Pre-A1" ? "A1" : r.cefr,
        sitting: null,
        at: r.measured_at,
      });
  const seen = new Set<string>();
  for (const r of tests ?? []) {
    if (!r.user_id || !r.level || !r.finished_at || seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    const other = found.get(r.user_id);
    if (other?.at && Date.parse(other.at) > Date.parse(r.finished_at)) continue;
    found.set(r.user_id, {
      current: levelLabel(r.level),
      start: startLabel(r.level),
      sitting: r.id,
      at: r.finished_at,
    });
  }
  return found;
}

/**
 * For the Owner: learners whose lessons are not open yet (those who took a placement test
 * first), and the last 20 approved by hand. Row security shows them only to visibility managers.
 */
export async function approvalLists(): Promise<{ waiting: ApprovalRow[]; recent: ApprovalRow[] }> {
  const db = await createClient();
  const [{ data: people }, { data: done }] = await Promise.all([
    db
      .from("profiles")
      .select("id, full_name, email, learning_approvals!learning_approvals_user_id_fkey(user_id)")
      .eq("kind", "student")
      .eq("status", "active")
      .is("learning_approvals", null)
      .order("created_at", { ascending: false })
      .limit(200),
    db
      .from("learning_approvals")
      .select("approved_at, profiles!learning_approvals_user_id_fkey(id, full_name, email)")
      .not("approved_by", "is", null)
      .order("approved_at", { ascending: false })
      .limit(20),
  ]);
  const waitingPeople: Person[] = people ?? [];
  const recentPeople = (done ?? []).flatMap((r) =>
    r.profiles ? [{ ...r.profiles, approvedAt: r.approved_at }] : [],
  );
  const levels = await levelsOf([...waitingPeople, ...recentPeople].map((p) => p.id));
  const row = (p: Person, at?: string): ApprovalRow => {
    const l = levels.get(p.id);
    return {
      id: p.id,
      name: p.full_name,
      email: p.email ?? "",
      current: l?.current ?? null,
      start: l?.start ?? null,
      sitting: l?.sitting ?? null,
      at: at ?? l?.at ?? null,
    };
  };
  const waiting = waitingPeople
    .map((p) => row(p))
    // Those who have taken the test first, newest first.
    .sort((a, b) => Number(!a.at) - Number(!b.at) || (b.at ?? "").localeCompare(a.at ?? ""));
  return { waiting, recent: recentPeople.map((p) => row(p, p.approvedAt)) };
}
