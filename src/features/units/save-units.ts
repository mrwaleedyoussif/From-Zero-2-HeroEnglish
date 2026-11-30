import "server-only";
import { createHash } from "node:crypto";
import { check } from "@/lib/action-result";
import type { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/db";
import { freeSlots } from "./free-slots";
import type { UnitsImportResult } from "./import";
import type { Unit } from "./schema";

/**
 * Save checked units: unchanged ones are counted and left alone, and a unit whose place is
 * held by another one that learners have worked on is reported instead (see free-slots).
 * Returns how many were written.
 */
export async function saveUnits(
  db: Awaited<ReturnType<typeof createClient>>,
  units: Unit[],
  result: UnitsImportResult,
  problem: (file: string, message: string) => void,
): Promise<number> {
  if (units.length === 0) return 0;
  const { data: existing } = await db
    .from("course_units")
    .select("id, hash")
    .in(
      "id",
      units.map((u) => u.id),
    );
  const known = new Map((existing ?? []).map((u) => [u.id, u.hash]));
  const rows = new Map<string, object>();
  for (const unit of units) {
    const hash = createHash("sha256").update(JSON.stringify(unit)).digest("hex");
    if (known.get(unit.id) === hash) {
      result.unchanged++;
      continue;
    }
    rows.set(unit.id, {
      id: unit.id,
      strand: unit.strand,
      level: unit.level,
      unit: unit.unit,
      title: unit.title,
      title_ar: unit.title_ar ?? null,
      content: unit as unknown as NonNullable<Json>,
      hash,
      status: "active",
    });
  }
  const held = await freeSlots(db, [...rows.values()] as never, problem);
  for (const id of held) rows.delete(id);
  if (rows.size > 0)
    check(await db.from("course_units").upsert([...rows.values()] as never, { onConflict: "id" }));
  return rows.size;
}
