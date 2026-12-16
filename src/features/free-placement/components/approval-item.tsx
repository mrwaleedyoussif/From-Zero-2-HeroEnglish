"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { setApproval } from "../approval-actions";
import type { ApprovalRow } from "../approvals";

/** Owner: one learner waiting for their lessons to open (or approved, to close again). */
export function ApprovalItem({
  row,
  when,
  approved,
  canDecide,
}: {
  row: ApprovalRow;
  /** "Tested <date>" or "Approved <date>", formatted on the server. */
  when: string;
  approved: boolean;
  canDecide: boolean;
}) {
  const t = useTranslations("Approvals");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const decide = (open: boolean) =>
    start(async () => {
      setError(null);
      const r = await setApproval({ user: row.id, open });
      if (!r.ok) setError(te(r.error));
      router.refresh();
    });
  return (
    <li
      className="flex flex-col gap-2 rounded-xl border p-4"
      data-approval={approved ? "approved" : "waiting"}
      data-approval-email={row.email}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{row.name || t("learner")}</span>
        <span className="text-sm text-muted-foreground" dir="ltr">
          {row.email}
        </span>
        {row.current ? (
          <>
            <Badge variant="secondary">
              {t("current")}: <bdi dir="ltr">{row.current}</bdi>
            </Badge>
            <Badge>
              {t("start")}: <bdi dir="ltr">{row.start}</bdi>
            </Badge>
          </>
        ) : (
          <Badge variant="outline">{t("noTest")}</Badge>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{when}</p>
      <div className="flex flex-wrap items-center gap-2">
        {canDecide &&
          (approved ? (
            <Button variant="outline" onClick={() => decide(false)} disabled={pending}>
              {t("close")}
            </Button>
          ) : (
            <Button onClick={() => decide(true)} disabled={pending} data-approval-open>
              {t("approve")}
            </Button>
          ))}
        {row.sitting && (
          <Button asChild variant="ghost">
            <Link href={`/placement/result/${row.sitting}`}>{t("result")}</Link>
          </Button>
        )}
        <Button asChild variant="ghost">
          <Link href={`/owner/users/${row.id}`}>{t("departments")}</Link>
        </Button>
      </div>
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}
