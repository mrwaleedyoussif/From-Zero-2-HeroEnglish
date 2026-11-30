"use client";

import { useTranslations } from "next-intl";
import { Cheer } from "@/features/rewards/components/cheer";
import type { WritingFeedback } from "../writing-feedback";
import { meanOf, ScoreRings } from "./score-rings";

type Note = WritingFeedback["notes"][number];

/** Why one criterion got its mark, and the corrections that go with it. */
function WritingNote({ note: n }: { note: Note }) {
  const t = useTranslations("Units");
  return (
    <>
      {n.en ? (
        <>
          {n.en}
          <span lang="ar" dir="rtl" className="block text-muted-foreground">
            {n.ar}
          </span>
        </>
      ) : (
        <>
          {t(`wf.${n.code ?? "needsReader"}`, { n: n.n ?? 0, min: n.min ?? 0, max: n.max ?? 0 })}{" "}
          {n.key === "punctuation"
            ? n.list?.map((slip) => t(`slip.${slip}`)).join(" ")
            : n.list && n.list.length > 0 && <strong dir="ltr">{n.list.join(" · ")}</strong>}
        </>
      )}
      {n.fixes?.map((f) => (
        <span key={f.wrong} dir="ltr" className="block text-start">
          <s className="opacity-80">{f.wrong}</s> → <strong>{f.right}</strong>
        </span>
      ))}
    </>
  );
}

/**
 * Feedback on the writing task: the seven criteria as coloured circles (each marked out of 4,
 * shown as a percentage) and the overall mark; the reasons open on a tap. A new submission
 * (`fresh`) is celebrated with a sound and stars.
 */
export function WritingResult({
  feedback,
  fresh = false,
}: {
  feedback: WritingFeedback;
  fresh?: boolean;
}) {
  const t = useTranslations("Units");
  const overall = meanOf(
    feedback.notes.map((n) => (n.score === null ? null : Math.round((n.score / 4) * 100))),
  );
  return (
    <section
      aria-label={t("writingFeedback")}
      data-writing-feedback={feedback.source}
      className="flex flex-col gap-3"
    >
      <h3 className="font-bold">{t("writingFeedback")}</h3>
      {feedback.summary && (
        <p className="unit-feedback rounded-xl px-3 py-2" data-kind="right">
          {feedback.summary.en}
          <span lang="ar" dir="rtl" className="block text-sm">
            {feedback.summary.ar}
          </span>
        </p>
      )}
      {fresh && <Cheer score={overall ?? 0} tip={t("writingTip")} />}
      <ScoreRings
        overall={overall}
        items={feedback.notes.map((n) => ({
          key: n.key,
          label: t(`wcrit.${n.key}`),
          value: n.score === null ? null : Math.round((n.score / 4) * 100),
          note: <WritingNote note={n} />,
        }))}
      />
      {feedback.source === "rules" && (
        <p className="text-xs text-muted-foreground">{t("writingRulesNote")}</p>
      )}
    </section>
  );
}
