"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { answerFree, dropListening, endFree, type Step } from "../actions";
import type { PublicQuestion } from "../schema";
import { Clock } from "./clock";
import { Listen } from "./listen";
import { RichText } from "./rich-text";

const LETTERS = ["A", "B", "C", "D"];

/**
 * The test itself: one question on screen, no going back, and no word on whether an answer was
 * right until the end. Each answer goes to the server, which marks it and sends the next
 * question, chosen from how the taker has done so far.
 */
export function Runner({ first }: { first: PublicQuestion }) {
  const t = useTranslations("FreeTest");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [q, setQ] = useState(first);
  const [choice, setChoice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (q !== first) top.current?.focus();
  }, [q, first]);

  const take = (r: Awaited<ReturnType<typeof answerFree>>) => {
    if (!r.ok || !r.data) {
      setBusy(false);
      return setError(te(r.ok ? "failed" : r.error));
    }
    const step: Step = r.data;
    if ("gone" in step) return router.replace("/placement");
    if ("done" in step) return router.replace(`/placement/result/${step.done}`);
    setQ(step.question);
    setChoice(null);
    setBusy(false);
  };
  const failed = () => ({ ok: false as const, error: "failed" });
  /** Send the answer chosen; when the time is up with none chosen, only end the test. */
  const send = async (timeUp = false) => {
    if (!choice && !timeUp) return;
    setBusy(true);
    setError(null);
    window.speechSynthesis?.cancel();
    const sent = choice ? answerFree(q.n, choice === "skip" ? null : choice) : endFree();
    take(await sent.catch(failed));
  };
  const noSound = async () => {
    setBusy(true);
    window.speechSynthesis?.cancel();
    take(await dropListening().catch(failed));
  };

  return (
    <section
      className="z2h-auth rounded-3xl p-5 sm:p-6"
      data-tone="sky"
      data-free-question={q.n}
      data-free-skill={q.skill}
    >
      <div className="mb-4 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <h1 ref={top} tabIndex={-1} className="text-lg font-extrabold outline-none">
              {t("question", { n: q.n, total: q.total })}
            </h1>
            <Clock key={q.n} left={q.left} onEnd={() => send(true)} />
          </span>
          <span
            data-skill={q.skill}
            data-free-tag={q.level}
            className="fp-chip shrink-0 rounded-2xl px-3 py-1 text-end text-sm leading-tight font-bold"
          >
            {t(`skillFull.${q.skill}`)}
            <br />
            {t("levelTag", { level: q.level })}
          </span>
        </div>
        <div
          className="fp-bar h-2.5 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={q.total}
          aria-valuenow={q.n - 1}
          aria-label={t("progress")}
        >
          <i style={{ width: `${((q.n - 1) / q.total) * 100}%` }} />
        </div>
      </div>

      {(q.passage || q.audio) && (
        <p className="mb-2 text-sm font-semibold text-[#f6dc9c]">
          {t(
            q.audio
              ? q.part === 2
                ? "sameAudio"
                : "listenFirst"
              : q.part === 2
                ? "sameText"
                : "readFirst",
          )}
        </p>
      )}
      {q.passage && (
        <article
          lang="en"
          dir="ltr"
          className="mb-4 max-h-[50dvh] overflow-y-auto rounded-2xl border border-white/15 bg-white/5 p-4 text-start leading-relaxed"
          data-free-passage
          tabIndex={0}
        >
          {q.passage.title && <h2 className="mb-2 font-bold">{q.passage.title}</h2>}
          <p className="whitespace-pre-line">{q.passage.text}</p>
        </article>
      )}
      {q.audio && (
        <div className="mb-4">
          <Listen key={`${q.audio.key}-${q.n}`} audio={q.audio} onNoSound={noSound} />
        </div>
      )}

      <p
        lang="en"
        dir="ltr"
        className="mb-4 text-start text-lg font-semibold whitespace-pre-line"
        data-free-stem
      >
        <RichText text={q.stem} big />
      </p>
      <div role="radiogroup" aria-label={t("options")} className="flex flex-col gap-2.5">
        {q.options.map((o, i) => (
          <button
            key={o.oid}
            type="button"
            role="radio"
            aria-checked={choice === o.oid}
            data-on={choice === o.oid}
            data-free-option={o.oid}
            onClick={() => setChoice(o.oid)}
            lang="en"
            dir="ltr"
            className="fp-option flex min-h-12 items-center gap-3 rounded-2xl px-4 py-2.5 text-start outline-none focus-visible:ring-4 focus-visible:ring-white"
          >
            <span
              aria-hidden
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 font-bold"
            >
              {LETTERS[i]}
            </span>
            <span>
              <RichText text={o.text} />
            </span>
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={choice === "skip"}
          data-on={choice === "skip"}
          data-free-option="skip"
          onClick={() => setChoice("skip")}
          className="fp-option min-h-12 rounded-2xl border-dashed px-4 py-2.5 text-start text-[var(--z-soft)] outline-none focus-visible:ring-4 focus-visible:ring-white"
        >
          {t("dontKnow")}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 font-semibold text-[#ffb4b4]">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--z-soft)]">{choice ? "" : t("chooseFirst")}</p>
        <Button
          onClick={() => send()}
          disabled={!choice || busy}
          className="min-h-12 px-8 text-base"
          data-free-next
        >
          {busy ? t("saving") : q.n === q.total ? t("finish") : t("next")}
        </Button>
      </div>
    </section>
  );
}
