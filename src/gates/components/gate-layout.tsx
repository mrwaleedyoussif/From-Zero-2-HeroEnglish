import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { SignedInHeader } from "@/features/auth/components/signed-in-header";
import { QuickFind } from "@/features/find/components/quick-find";
import { findablePages } from "@/features/find/pages";
import { canSomewhere } from "@/lib/auth/can";
import { awaitsApproval } from "@/features/free-placement/approval";
import { needsPlacement } from "@/features/free-placement/required";
import { trialIsOver } from "@/features/learners/trial";
import { OnlineBadge } from "@/features/presence/components/online-badge";
import { Heartbeat } from "@/features/presence/components/heartbeat";
import { NotificationBell } from "@/features/learning/notifications/bell";
import { enterableGates, requireGate } from "../access";
import type { GateConfig } from "../types";
import { DriveBanner } from "./drive-banner";
import { FreePeriodBanner } from "./free-period-banner";
import { GateNav } from "./gate-nav";
import { GateSwitcher } from "./gate-switcher";
import { SchoolThemeStyle } from "./school-theme-style";
import "./gate-shell.css";

/** Shared layout for every gate: header, gate switcher, nav from config, theme. */
export async function GateLayout({
  gate,
  params,
  staffShell,
  children,
}: {
  gate: GateConfig;
  /** Staff holding this permission keep their own staff gate's menu and look here. */
  staffShell?: string;
  params: Promise<{ locale: string }>;
  children: ReactNode;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireGate(locale, gate);
  if (await trialIsOver(actor)) redirect({ href: "/learner/pending?trial=over", locale });
  // A learner without a level finds it first: the placement test suggests where to start.
  if (gate.placementFirst && (await needsPlacement(actor)))
    redirect({ href: "/placement", locale });
  // After the test a learner waits until the Owner opens their lessons.
  if (gate.placementFirst && (await awaitsApproval(actor)))
    redirect({ href: "/placement/waiting", locale });
  const others = await enterableGates(actor);
  // A teacher in the learners' pages keeps the teacher menu and look (see staffShell).
  const shell =
    (staffShell &&
      (await canSomewhere(actor, staffShell)) &&
      others.find((g) => g.theme === "staff")) ||
    gate;
  const schoolId = actor.effective.school_id;

  return (
    <div
      data-theme={shell.theme === "student" ? "student" : undefined}
      data-school-theme={shell.theme === "staff" && schoolId ? schoolId : undefined}
      className="flex flex-1 flex-col bg-background"
    >
      {shell.theme === "staff" && schoolId && <SchoolThemeStyle schoolId={schoolId} />}
      <SignedInHeader
        actor={actor}
        under={<OnlineBadge actor={actor} gate={shell.key} />}
        extra={
          <>
            <QuickFind pages={await findablePages(actor, others)} />
            <NotificationBell actor={actor} />
          </>
        }
        switcher={
          others.length >= 2 ? <GateSwitcher current={shell.key} gates={others} /> : undefined
        }
      />
      <FreePeriodBanner actor={actor} />
      <DriveBanner actor={actor} />
      <div className="flex flex-1 flex-col md:flex-row">
        <GateNav gate={shell} actor={actor} />
        <main className="gate-main flex min-w-0 flex-1 flex-col gap-6 p-4 pb-24 md:p-6 md:pb-24">
          {children}
        </main>
      </div>
      {!actor.viewAs && <Heartbeat />}
      <Toaster />
    </div>
  );
}
