import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { SignedInHeader } from "@/features/auth/components/signed-in-header";
import { QuickFind } from "@/features/find/components/quick-find";
import { findablePages } from "@/features/find/pages";
import { NotificationBell } from "@/features/learning/notifications/bell";
import { Heartbeat } from "@/features/presence/components/heartbeat";
import { OnlineBadge } from "@/features/presence/components/online-badge";
import type { Actor } from "@/lib/auth/session";
import type { GateConfig } from "../types";
import { DriveBanner } from "./drive-banner";
import { FreePeriodBanner } from "./free-period-banner";
import { GateNav } from "./gate-nav";
import { SchoolThemeStyle } from "./school-theme-style";
import "./gate-shell.css";

/** The frame of every signed-in page: header, the person's one menu, and the look of `look`. */
export async function PersonShell({
  actor,
  gates,
  look,
  children,
}: {
  actor: Actor;
  /** Every gate this person may enter, best first. */
  gates: readonly GateConfig[];
  look: GateConfig;
  children: ReactNode;
}) {
  const schoolId = look.theme === "staff" ? actor.effective.school_id : null;
  return (
    <div
      data-theme={look.theme === "student" ? "student" : undefined}
      data-school-theme={schoolId ?? undefined}
      className="flex flex-1 flex-col bg-background"
    >
      {schoolId && <SchoolThemeStyle schoolId={schoolId} />}
      <SignedInHeader
        actor={actor}
        under={<OnlineBadge actor={actor} gate={look.key} />}
        extra={
          <>
            <QuickFind pages={await findablePages(actor, gates)} />
            <NotificationBell actor={actor} />
          </>
        }
      />
      <FreePeriodBanner actor={actor} />
      <DriveBanner actor={actor} />
      <div className="flex flex-1 flex-col md:flex-row">
        <GateNav gates={gates} actor={actor} />
        <main className="gate-main flex min-w-0 flex-1 flex-col gap-6 p-4 pb-24 md:p-6 md:pb-24">
          {children}
        </main>
      </div>
      {!actor.viewAs && <Heartbeat />}
      <Toaster />
    </div>
  );
}
