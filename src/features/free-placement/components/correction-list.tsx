"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { decideCorrection } from "../correction-actions";
import type { CorrectionRequest } from "../corrections";
import { countWords } from "../words";

/** Owner: one writing correction request with its decision buttons. */
export function CorrectionItem({
  item,
  asked,
  canDecide,
}: {
  item: CorrectionRequest;
  /** "Asked <date>", formatted on the server. */
  asked: string;
  canDecide: boolean;
}) {
  const t = useTranslations("Corrections");
  const tt = useTranslations("FreeTest.tasks");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const decide = async (approve: boolean) => {
    setBusy(true);
    setError(null);
    const r = await decideCorrection({ id: item.id, approve });
    setBusy(false);
    if (!r.ok) setError(te(r.error));
    router.refresh();
  };
  const open = item.status === "requested" || item.status === "approved";
  return (
    <li className="flex flex-col gap-2 rounded-xl border p-4" data-correction={item.status}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{item.learner || t("learner")}</span>
        <span className="text-sm text-muted-foreground" dir="ltr">
          {item.email}
        </span>
        <Badge variant={item.status === "marked" ? "default" : "secondary"}>
          {t(`status.${item.status}`)}
        </Badge>
        {item.total !== null && (
          <Badge variant="outline">{tt("total", { total: item.total, max: 20 })}</Badge>
        )}
      </div>
      <p className="text-sm">
        <b dir="ltr">{item.task}</b> · {t("level", { level: item.level })} · {asked}
        {item.price !== null && <> · ${item.price}</>}
      </p>
      {item.prompt && (
        <p className="text-sm text-muted-foreground" dir="ltr">
          {item.prompt}
        </p>
      )}
      <p className="rounded-lg bg-muted p-3 text-sm whitespace-pre-line" dir="ltr">
        {item.answer}
      </p>
      <p className="text-xs text-muted-foreground">
        {tt("writing.words", { count: countWords(item.answer) })}
      </p>
      {open && canDecide && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => decide(true)} disabled={busy} data-correction-approve>
            {item.status === "approved" ? t("retry") : t("approve")}
          </Button>
          {item.status === "requested" && (
            <Button variant="outline" onClick={() => decide(false)} disabled={busy}>
              {t("decline")}
            </Button>
          )}
        </div>
      )}
      {busy && <p className="text-sm">{tt("speaking.marking")}</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}
    </li>
  );
}
