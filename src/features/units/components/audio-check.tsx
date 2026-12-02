"use client";

import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { type AudioCheck, checkAudio } from "../audio-check-action";

/** Owner: a button that tries a few recordings from Drive and says what to fix if they fail. */
export function AudioCheckButton() {
  const t = useTranslations("Units");
  const te = useTranslations("Errors");
  const [check, setCheck] = useState<AudioCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-4" data-audio-check>
      <p className="text-sm text-muted-foreground">{t("audioCheckHelp")}</p>
      <Button
        variant="outline"
        className="self-start"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await checkAudio();
            if (!r.ok || !r.data) return setError(te(r.ok ? "failed" : r.error));
            setCheck(r.data);
          })
        }
      >
        <Volume2 aria-hidden className="size-4" />
        {pending ? t("aiChecking") : t("audioCheckButton")}
      </Button>
      {error && (
        <p role="alert" className="font-semibold text-destructive">
          {error}
        </p>
      )}
      {check && (
        <div
          aria-live="polite"
          data-audio-result={check.result}
          data-kind={check.result === "ok" ? "right" : "hint"}
          className="unit-feedback rounded-xl px-3 py-2 text-sm font-medium"
        >
          <p>
            {t(`audioCheck.${check.result}`, {
              total: check.total,
              tried: check.tried,
              failed: check.failed.length,
            })}
          </p>
          {check.failed.length > 0 && (
            <p dir="ltr" className="mt-1 font-normal">
              {check.failed.slice(0, 4).join(", ")}
            </p>
          )}
          {check.detail && (
            <p dir="ltr" className="mt-1 font-normal" data-audio-detail>
              {t("audioCheckDetail")} <code>{check.detail}</code>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
