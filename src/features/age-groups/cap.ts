import "server-only";
import { departmentOfStrand } from "@/features/departments/content-limit";
import { allDepartments } from "@/features/departments/states";
import { placedLevel } from "@/features/units/placed-level";
import type { Level } from "@/features/units/schema";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { type Group, groupTop, lessonsTop } from "./groups";
import { learnerGroup } from "./queries";

/**
 * The highest level a learner sees in a General English department (their group's levels), or
 * null for no limit: exam preparation, and staff who may see all content (they may look at one
 * group's levels: `stage`).
 */
export async function unitsTop(actor: Actor, strand: string, stage?: Group): Promise<Level | null> {
  if (departmentOfStrand(allDepartments(), strand)?.division !== "general") return null;
  if (await canSomewhere(actor, "content:view")) return stage ? groupTop(stage) : null;
  const id = actor.effective.id;
  const [{ group }, placed] = await Promise.all([learnerGroup(id), placedLevel(id)]);
  return lessonsTop(group, placed);
}
