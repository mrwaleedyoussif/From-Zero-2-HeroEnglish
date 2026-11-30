"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ProgressRing } from "@/components/progress-ring";

export interface RingItem {
  key: string;
  label: string;
  /** 0–100, or null when it could not be measured. */
  value: number | null;
  /** The reason behind the mark, shown only when the learner opens the notes. */
  note?: ReactNode;
}

/**
 * An evaluation as coloured circles: the overall mark big, each criterion beside it (green from
 * 80, amber from 50, rose below). The reasons stay one tap away instead of filling the screen.
 */
export function ScoreRings({
  overall,
  items,
  extra,
  big = false,
}: {
  /** Larger circles, for a result that should stand out (speaking and shadowing). */
  big?: boolean;
  overall: number | null;
  items: RingItem[];
  /** More detail under the notes (corrections, words to practise). */
  extra?: ReactNode;
}) {
  const t = useTranslations("Units");
  const notes = items.filter((i) => i.note);
  return (
    <div className="flex flex-col gap-3" data-score-rings={overall ?? ""}>
      <div className="flex flex-wrap items-start justify-center gap-4">
        <ProgressRing value={overall} label={t("overall")} size={big ? 170 : 120} />
        <ul className="flex flex-wrap justify-center gap-3">
          {items.map((i) => (
            <li key={i.key} data-criterion={i.key}>
              <ProgressRing value={i.value} label={i.label} size={big ? 110 : 84} />
            </li>
          ))}
        </ul>
      </div>
      {(notes.length > 0 || extra) && (
        <details className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold">{t("whyMarks")}</summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {notes.map((i) => (
              <li key={i.key}>
                <strong>{i.label}:</strong> {i.note}
              </li>
            ))}
          </ul>
          {extra}
        </details>
      )}
    </div>
  );
}

/** The mean of the measured marks, or null when none was measured. */
export function meanOf(values: (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : null;
}
