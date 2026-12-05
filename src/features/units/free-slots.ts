import "server-only";
import { check } from "@/lib/action-result";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;
interface Row {
  id: string;
  strand: string;
  level: string;
  unit: number;
}
const slot = (r: { strand: string; level: string; unit: number }) =>
  `${r.strand}|${r.level}|${r.unit}`;

/**
 * A unit's place in its course (strand, level, number) belongs to one unit. When an import
 * puts a unit where another one (with another id) sits, the old one was placed there by an
 * earlier, mistaken import: it is removed if no learner has worked on it, so the import can
 * go on. If learners have, the new unit is held back and reported instead.
 * Returns the ids of the incoming units that must not be saved.
 */
export async function freeSlots(
  db: Db,
  rows: Row[],
  problem: (file: string, message: string) => void,
): Promise<Set<string>> {
  const held = new Set<string>();
  if (rows.length === 0) return held;
  const incoming = new Map(rows.map((r) => [slot(r), r]));
  const ids = new Set(rows.map((r) => r.id));
  const { data } = await db
    .from("course_units")
    .select("id, strand, level, unit")
    .in("strand", [...new Set(rows.map((r) => r.strand))])
    .in("unit", [...new Set(rows.map((r) => r.unit))])
    // An archived unit holds no place: only one active unit sits at each place.
    .eq("status", "active");
  const holders = (data ?? []).filter((d) => {
    const mine = incoming.get(slot(d));
    return mine && mine.id !== d.id && !ids.has(d.id);
  });
  if (holders.length === 0) return held;
  // Every learner's work counts, not only what this user may see: read it with the server key
  // (the caller has already been checked for content:import).
  const { data: used, error } = await createAdminClient()
    .from("course_unit_progress")
    .select("unit_id")
    .in(
      "unit_id",
      holders.map((h) => h.id),
    );
  if (error) throw error;
  const worked = new Set((used ?? []).map((u) => u.unit_id));
  const free = holders.filter((h) => !worked.has(h.id)).map((h) => h.id);
  for (const h of holders)
    if (worked.has(h.id)) {
      const mine = incoming.get(slot(h));
      if (mine) held.add(mine.id);
      problem(mine?.id ?? h.id, `its place (${h.level}, unit ${h.unit}) is used by ${h.id}`);
    }
  if (free.length) check(await db.from("course_units").delete().in("id", free));
  return held;
}
