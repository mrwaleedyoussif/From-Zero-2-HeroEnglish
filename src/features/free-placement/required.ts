import "server-only";
import { cache } from "react";
import { placedLevel } from "@/features/units/placed-level";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { isVisible } from "@/lib/visibility/server";
import { bankPool, freeSettings } from "./pool";

/**
 * Whether this learner must take the placement test before anything else: they may take one,
 * they have no level yet (no placement result in the app, no finished free test), the Owner
 * keeps the rule on (feature.placementFirst) and the test can really be taken. Never for staff,
 * nor while someone views the app as a learner. Cheapest checks first; per request.
 */
export const needsPlacement = cache(async (actor: Actor): Promise<boolean> => {
  if (actor.viewAs) return false;
  if (!(await isVisible(actor, "feature.placementFirst"))) return false;
  if (!(await canSomewhere(actor, "placement:take"))) return false;
  if (await canSomewhere(actor, "content:view")) return false;
  if (await placedLevel(actor.effective.id)) return false;
  const settings = await freeSettings();
  if (!settings.open) return false;
  return (await bankPool(settings.levelTests).catch(() => [])).length > 0;
});
