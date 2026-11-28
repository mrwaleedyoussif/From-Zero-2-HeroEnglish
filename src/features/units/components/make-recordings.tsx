"use client";

import { AudioLines, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type RecordingJob, recordingsToMake, recordUnit } from "../recording-actions";

interface Plan {
  jobs: RecordingJob[];
  left: number | null;
}

/**
 * Owner: record the units' words and texts in natural voices. It first counts what is missing
 * and what it costs, then records a few files at a time up to the credit limit typed here; it
 * can be stopped and carries on from where it stopped next time.
 */
export function MakeRecordings() {
  const t = useTranslations("Units.recordings");
  const te = useTranslations("Errors");
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [limit, setLimit] = useState("");
  const [state, setState] = useState<{ made: number; used: number } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const stop = useRef(false);

  const count = async () => {
    setBusy(true);
    setNote(null);
    setState(null);
    try {
      const r = await recordingsToMake();
      if (!r.ok || !r.data) return setNote(te(r.ok ? "failed" : r.error));
      setPlan(r.data);
      const need = r.data.jobs.reduce((n, j) => n + j.credits, 0);
      setLimit(String(Math.min(need, r.data.left ?? need)));
    } catch {
      setNote(te("failed"));
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    if (!plan) return;
    const budget = Math.max(0, Math.floor(Number(limit) || 0));
    setBusy(true);
    setNote(null);
    stop.current = false;
    let made = 0;
    let used = 0;
    let why: string | null = null;
    setState({ made, used });
    try {
      jobs: for (const job of plan.jobs) {
        for (let left = job.files; left > 0;) {
          if (stop.current) break jobs;
          const r = await recordUnit({ unit: job.unit, kind: job.kind, budget: budget - used });
          if (!r.ok || !r.data) {
            why = te(r.ok ? "failed" : r.error);
            break jobs;
          }
          made += r.data.made;
          used += r.data.credits;
          setState({ made, used });
          if (r.data.outOfBudget) {
            why = t("limitReached");
            break jobs;
          }
          if (r.data.made === 0) break;
          left = r.data.left;
        }
      }
    } catch {
      why = te("failed");
    }
    setNote([t("done", { made, used }), why].filter(Boolean).join(" "));
    setPlan(null);
    setBusy(false);
  };

  const files = plan?.jobs.reduce((n, j) => n + j.files, 0) ?? 0;
  const need = plan?.jobs.reduce((n, j) => n + j.credits, 0) ?? 0;
  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" data-make-recordings>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      {plan && (
        <div className="flex flex-col gap-2 text-sm" data-recordings-plan={files}>
          <p className="font-medium">
            {t("toMake", { files, credits: need })}{" "}
            {plan.left !== null && t("creditsLeft", { left: plan.left })}
          </p>
          {files > 0 && (
            <div className="flex max-w-xs flex-col gap-1">
              <Label htmlFor="recordings-limit">{t("limit")}</Label>
              <Input
                id="recordings-limit"
                inputMode="numeric"
                value={limit}
                onChange={(e) => setLimit(e.target.value.replace(/\D/g, "").slice(0, 7))}
                disabled={busy}
              />
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {plan && files > 0 ? (
          <Button onClick={run} disabled={busy || !Number(limit)}>
            <AudioLines aria-hidden className="size-4" />
            {t("start")}
          </Button>
        ) : (
          <Button variant="outline" onClick={count} disabled={busy}>
            <AudioLines aria-hidden className="size-4" />
            {t("count")}
          </Button>
        )}
        {busy && state && (
          <Button variant="ghost" onClick={() => (stop.current = true)}>
            <Square aria-hidden className="size-4" />
            {t("stop")}
          </Button>
        )}
      </div>
      <div aria-live="polite" className="text-sm">
        {busy && state && (
          <>
            <progress value={state.used} max={Math.max(1, Number(limit) || 1)} className="w-full" />
            <p>{t("progress", state)}</p>
          </>
        )}
        {note && (
          <p className="font-medium" data-recordings-note>
            {note}
          </p>
        )}
      </div>
    </div>
  );
}
