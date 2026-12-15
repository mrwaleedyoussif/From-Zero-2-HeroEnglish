"use client";

import { Mic, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { markSpeaking } from "../task-actions";
import type { TaskMarks } from "../task-ai";
import { TaskMarksView } from "./task-marks";
import { type Heard, useListen } from "./use-listen";

export interface SpeakingView {
  title: string;
  asks: string[];
  follow: string[];
  time: string;
  pictures: string[];
  sample: string | null;
}

const box = "rounded-2xl border border-white/15 bg-[#132544] p-4 sm:p-5 flex flex-col gap-3";

/** The speaking task: answer the questions aloud; the app marks what it heard at once. */
export function SpeakingTask({
  attempt,
  task,
  left: leftBefore,
  transcript,
  marks,
}: {
  attempt: string;
  task: SpeakingView;
  /** Tries left for this sitting. */
  left: number;
  transcript: string;
  marks: TaskMarks | null;
}) {
  const t = useTranslations("FreeTest.tasks");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<Heard | null>(null);
  const [left, setLeft] = useState(leftBefore);

  const done = async (h: Heard) => {
    setHeard(h);
    if (!h.transcript) return setError(t("speaking.nothing"));
    setBusy(true);
    setError(null);
    const r = await markSpeaking({
      attempt,
      transcript: h.transcript,
      seconds: h.seconds,
      confidence: h.confidence,
    });
    setBusy(false);
    setLeft((n) => Math.max(0, n - 1));
    if (!r.ok) setError(te(r.error));
    router.refresh();
  };
  const listen = useListen((h) => void done(h));

  return (
    <section className={box} data-task="speaking">
      <h3 className="text-lg font-bold">
        {t("speaking.title")}: <span dir="ltr">{task.title}</span>
      </h3>
      {task.pictures.length > 0 && (
        <>
          <p className="text-sm">{t("speaking.pictures")}</p>
          <div className="flex flex-wrap gap-2">
            {task.pictures.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- small bundled pictures
              <img
                key={src}
                src={src}
                alt={`${i + 1}`}
                className="h-28 w-auto rounded-xl bg-white p-1"
                data-task-pic
              />
            ))}
          </div>
        </>
      )}
      {task.asks.length > 0 && (
        <div>
          <p className="text-sm font-semibold">{t("speaking.asks")}</p>
          <ul className="list-disc ps-5" dir="ltr">
            {task.asks.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      )}
      {task.follow.length > 0 && (
        <p className="text-sm">
          <b>{t("speaking.follow")}</b> <span dir="ltr">{task.follow.join(" ")}</span>
        </p>
      )}
      {task.time && (
        <p className="text-sm">
          <b>{t("speaking.time")}</b> <bdi dir="ltr">{task.time}</bdi>
        </p>
      )}
      {!listen.supported ? (
        <p className="text-sm font-semibold">{t("speaking.unsupported")}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {left > 0 && (
            <button
              type="button"
              onClick={listen.listening ? listen.stop : listen.start}
              disabled={busy}
              aria-pressed={listen.listening}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#be123c] px-5 font-bold text-white outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60"
              data-task-speak
            >
              {listen.listening ? (
                <Square aria-hidden className="size-4" />
              ) : (
                <Mic aria-hidden className="size-4" />
              )}
              {listen.listening ? t("speaking.stop") : t("speaking.start")}
            </button>
          )}
          <span className="text-sm text-[var(--z-soft)]">{t("speaking.tries", { left })}</span>
          {busy && <span aria-live="polite">{t("speaking.marking")}</span>}
        </div>
      )}
      <p className="text-xs text-[var(--z-soft)]">{t("speaking.privacy")}</p>
      {heard?.playback && (
        <audio controls src={heard.playback} aria-label={t("speaking.playback")} />
      )}
      {(heard?.transcript || transcript) && (
        <p className="text-sm" dir="ltr">
          <b>{t("speaking.heard")}</b> {heard?.transcript || transcript}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-[#fca5a5]">
          {error}
        </p>
      )}
      {marks && !busy && <TaskMarksView marks={marks} title={t("speaking.marked")} />}
      {marks && task.sample && (
        <p className="text-sm" dir="ltr">
          <b>{t("model")}:</b> {task.sample}
        </p>
      )}
    </section>
  );
}
