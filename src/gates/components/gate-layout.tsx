import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { canSomewhere } from "@/lib/auth/can";
import { enterableGates, requireGate } from "../access";
import { requireEntry } from "../entry";
import type { GateConfig } from "../types";
import { PersonShell } from "./person-shell";

/** Shared layout for every gate's pages: allowed in, then the person's own frame and menu. */
export async function GateLayout({
  gate,
  params,
  staffShell,
  children,
}: {
  gate: GateConfig;
  /** Staff holding this permission keep the staff look here. */
  staffShell?: string;
  params: Promise<{ locale: string }>;
  children: ReactNode;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireGate(locale, gate);
  await requireEntry(locale, actor, gate);
  const gates = await enterableGates(actor);
  // A teacher in the learners' pages keeps the teacher look (see staffShell).
  const look =
    (staffShell &&
      (await canSomewhere(actor, staffShell)) &&
      gates.find((g) => g.theme === "staff")) ||
    gate;
  return (
    <PersonShell actor={actor} gates={gates} look={look}>
      {children}
    </PersonShell>
  );
}
