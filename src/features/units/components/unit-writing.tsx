"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { submitWriting } from "../actions";
import { countWords, type WritingFeedback } from "../writing-feedback";
import { WritingResult } from "./writing-result";

/** The writing task: a box that counts words; submitting keeps it and brings detailed feedback. */
export function UnitWriting({
  unitId,
  initial,
  range,
  earlier,
}: {
  unitId: string;
  initial: string;
  range?: [number, number];
  /** The feedback given last time. */
  earlier?: WritingFeedback;
}) {
  const t = useTranslations("Units");
  const [text, setText] = useState(initial);
  const [model, setModel] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(earlier ?? null);
  /** Counts this visit's submissions: only a new one is celebrated. */
  const [sent, setSent] = useState(0);
  const [pending, start] = useTransition();
  const words = countWords(text);
  const inRange = !range || (words >= range[0] && words <= range[1]);

  return (
    <div className="flex flex-col gap-3">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        dir="ltr"
        maxLength={6000}
        aria-label={t("yourWriting")}
        placeholder={t("yourWriting")}
        className="w-full rounded-xl border-2 border-border bg-background p-3 leading-relaxed outline-none focus-visible:border-ring"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          data-words={words}
          className={`unit-chip rounded-full px-3 py-1 text-sm font-semibold ${inRange ? "" : "opacity-80"}`}
        >
          {range
            ? t("wordsOf", { n: words, min: range[0], max: range[1] })
            : t("wordsCount", { n: words })}
        </p>
        <Button
          disabled={pending || !text.trim()}
          onClick={() =>
            start(async () => {
              const r = await submitWriting(unitId, text);
              if (!r.ok) return void toast.error(t("notSaved"));
              toast.success(t("saved"));
              setModel(r.data?.model ?? null);
              setFeedback(r.data?.feedback ?? null);
              setSent((n) => n + 1);
            })
          }
        >
          {t("saveWriting")}
        </Button>
      </div>
      {feedback && <WritingResult key={sent} feedback={feedback} fresh={sent > 0} />}
      {model && (
        <details open className="unit-feedback rounded-xl px-3 py-2" data-kind="answer">
          <summary className="cursor-pointer font-semibold">{t("modelAnswer")}</summary>
          <p className="mt-2 whitespace-pre-line">{model}</p>
        </details>
      )}
    </div>
  );
}
