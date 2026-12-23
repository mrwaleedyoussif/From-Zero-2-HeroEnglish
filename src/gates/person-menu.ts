import "server-only";
import type { Actor } from "@/lib/auth/session";
import { mergeSections, type MenuSection } from "./merge-sections";
import { navItemsFor } from "./nav-items";
import type { GateConfig } from "./types";

/** Everything one person may open, in one menu: a section for each gate they may enter. */
export async function menuFor(actor: Actor, gates: readonly GateConfig[]): Promise<MenuSection[]> {
  const all = await Promise.all(
    gates.map(async (gate) => ({ gate, items: await navItemsFor(actor, gate) })),
  );
  return mergeSections(all);
}
