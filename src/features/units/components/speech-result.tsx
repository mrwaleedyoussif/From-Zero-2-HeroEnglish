"use client";

import { useTranslations } from "next-intl";
import { Cheer } from "@/features/rewards/components/cheer";
import type { SpeechFeedback } from "../speech-actions";
import { ScoreRings } from "./score-rings";

/**
 * Feedback after speaking or shadowing, made to stand out: the celebration (or warm
 * encouragement with a tip), the score as big coloured circles, then each word said right ✓
 * or to practise ✗, what was heard and the learner's own recording.
 */
export function SpeechResult({
  heard,
  result,
  recording,
}: {
  heard: string;
  result: SpeechFeedback | null;
  /** The learner's own recording, to compare with the speaker. */
  recording: string | null;
}) {
  const t = useTranslations("Units");
  const good = (result?.score ?? 0) >= 60;
  return (
    <div
      className="speech-result flex flex-col gap-4 rounded-2xl border-2 p-4 sm:p-5"
      data-kind={good ? "right" : "hint"}
    >
      {result && (
        <>
          <Cheer score={result.score} tip={t("speechTip")} />
          <h4 className="text-center text-xl font-extrabold">{t("speechScore")}</h4>
          <ScoreRings
            big
            overall={result.score}
            items={result.criteria.map((c) => ({
              key: c.key,
              label: t(`crit.${c.key}`),
              value: c.score,
              note: (
                <>
                  {t(`sp.${c.code}`, { n: c.n ?? 0, got: c.got ?? 0 })}{" "}
                  {c.list && c.list.length > 0 && <strong dir="ltr">{c.list.join(" · ")}</strong>}
                </>
              ),
            }))}
          />
        </>
      )}
      {result?.marks && (
        <div data-word-marks className="flex flex-col gap-2">
          <strong>{t("speechWords")}</strong>
          <span dir="ltr" className="flex flex-wrap gap-2">
            {result.marks.map((m, i) => (
              <span
                key={i}
                data-word={m.ok ? "right" : "wrong"}
                className={
                  m.ok
                    ? "rounded-xl bg-success/15 px-3 py-1 text-lg font-bold text-success"
                    : "rounded-xl bg-destructive/15 px-3 py-1 text-lg font-bold text-destructive underline decoration-wavy"
                }
              >
                {m.ok ? "✓" : "✗"} {m.text}
              </span>
            ))}
          </span>
        </div>
      )}
      {result?.extra && result.extra.length > 0 && (
        <p data-word-extra>
          <strong>{t("speechExtra")}</strong> <span dir="ltr">{result.extra.join(" · ")}</span>
        </p>
      )}
      <p className="text-sm">
        <strong>{t("speechHeard")}</strong> <span dir="ltr">{heard || "—"}</span>
      </p>
      {recording && (
        <audio
          controls
          src={recording}
          aria-label={t("speechMine")}
          className="h-10 w-full max-w-sm"
        />
      )}
    </div>
  );
}
