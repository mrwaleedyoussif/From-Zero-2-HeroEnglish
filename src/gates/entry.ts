import "server-only";
import { awaitsApproval } from "@/features/free-placement/approval";
import { needsPlacement } from "@/features/free-placement/required";
import { trialIsOver } from "@/features/learners/trial";
import { redirect } from "@/i18n/navigation";
import type { Actor } from "@/lib/auth/session";
import type { GateConfig } from "./types";

/** What must happen before a person uses a gate: a live trial, the level test, the approval. */
export async function requireEntry(locale: string, actor: Actor, gate: GateConfig): Promise<void> {
  if (await trialIsOver(actor)) redirect({ href: "/learner/pending?trial=over", locale });
  if (!gate.placementFirst) return;
  // A learner without a level finds it first: the placement test suggests where to start.
  if (await needsPlacement(actor)) redirect({ href: "/placement", locale });
  // After the test a learner waits until the Owner opens their lessons.
  if (await awaitsApproval(actor)) redirect({ href: "/placement/waiting", locale });
}
