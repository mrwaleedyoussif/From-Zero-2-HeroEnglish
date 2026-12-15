"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { askForCorrection } from "../task-actions";
import type { TaskMarks } from "../task-ai";
import type { TaskStatus } from "../task-queries";
import { countWords } from "../words";
import { TaskMarksView } from "./task-marks";

export interface WritingView {
  title: string;
  prompt: string;
  promptAr: string;
  include: string[];
  length: string;
  /** The model answer: only sent once the writing is marked. */
  sample: string | null;
}

const box = "rounded-2xl border border-white/15 bg-[#132544] p-4 sm:p-5 flex flex-col gap-3";
const button =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-[#fbbf24] px-5 font-bold text-[#1b3157] outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-60";

/** The writing task: write, ask for a paid correction, then read the marks once approved. */
export function WritingTask({
  attempt,
  task,
  price,
  status,
  text: saved,
  marks,
}: {
  attempt: string;
  task: WritingView;
  price: number;
  status: TaskStatus | null;
  text: string;
  marks: TaskMarks | null;
}) {
  const t = useTranslations("FreeTest.tasks");
  const te = useTranslations("Errors");
  const ar = useLocale() === "ar";
  const router = useRouter();
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = status === "approved" || status === "marked";
  const words = countWords(text);

  const send = async () => {
    if (words < 3) return setError(t("writing.tooShort"));
    setBusy(true);
    setError(null);
    const r = await askForCorrection({ attempt, text });
    setBusy(false);
    if (!r.ok) return setError(te(r.error));
    router.refresh();
  };

  return (
    <section className={box} data-task="writing" data-task-status={status ?? "new"}>
      <h3 className="text-lg font-bold">
        {t("writing.title")}: <span dir="ltr">{task.title}</span>
      </h3>
      <p dir="ltr">{task.prompt}</p>
      {task.promptAr && (
        <p dir="rtl" lang="ar" className="text-sm text-[var(--z-soft)]">
          {task.promptAr}
        </p>
      )}
      {task.include.length > 0 && (
        <p className="text-sm">
          <b>{t("writing.include")}</b> <span dir="ltr">{task.include.join(" · ")}</span>
        </p>
      )}
      {task.length && (
        <p className="text-sm">
          <b>{t("writing.length")}</b> <bdi dir="ltr">{task.length}</bdi>
        </p>
      )}
      {marks ? (
        <>
          <p className="rounded-xl bg-white/5 p-3 text-sm whitespace-pre-line" dir="ltr">
            {saved}
          </p>
          <TaskMarksView marks={marks} title={t("writing.marked")} />
          {task.sample && (
            <p className="text-sm" dir="ltr">
              <b>{t("model")}:</b> {task.sample}
            </p>
          )}
        </>
      ) : (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            readOnly={locked}
            dir="ltr"
            lang="en"
            rows={7}
            maxLength={6000}
            spellCheck={false}
            placeholder={t("writing.placeholder")}
            aria-label={t("writing.title")}
            className="w-full rounded-xl border border-white/25 bg-white p-3 text-base text-[#10203d] outline-none focus-visible:ring-2 focus-visible:ring-[#fbbf24]"
            data-task-text
          />
          <div className="flex flex-wrap items-center gap-3">
            {!locked && (
              <button type="button" onClick={send} disabled={busy} className={button} data-task-ask>
                {status === "requested" ? t("writing.update") : t("writing.ask", { price })}
              </button>
            )}
            <span className="text-sm text-[var(--z-soft)]">
              {t("writing.words", { count: words })}
            </span>
          </div>
          {status && status !== "submitted" && (
            <p className="text-sm font-semibold" aria-live="polite" dir={ar ? "rtl" : "ltr"}>
              {t(`writing.${status}`, { price })}
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-[#fca5a5]">
          {error}
        </p>
      )}
    </section>
  );
}
