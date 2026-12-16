import { useLocale, useTranslations } from "next-intl";
import type { TaskMarks } from "../task-ai";

const KEYS = [
  "taskAchievement",
  "organization",
  "vocabularyRange",
  "grammarAccuracy",
  "fluency",
  "pronunciation",
  "interaction",
] as const;
const keyOf = (name: string) =>
  KEYS.find((k) => k.toLowerCase() === name.toLowerCase().replace(/\s+/g, ""));

/** A marked task: the total and its meaning, each criterion with feedback, and corrections. */
export function TaskMarksView({ marks, title }: { marks: TaskMarks; title: string }) {
  const t = useTranslations("FreeTest.tasks");
  const ar = useLocale() === "ar";
  const say = (text: { en: string; ar: string }) => (ar ? text.ar : text.en);
  const bands = t.raw("bands") as string[];
  return (
    <div className="flex flex-col gap-3" data-task-marks={marks.total}>
      <div className="flex flex-wrap items-baseline gap-3">
        <p className="font-bold">{title}</p>
        <span className="rounded-full bg-[#fbbf24] px-3 py-1 text-sm font-bold text-[#1b3157]">
          {t("total", { total: marks.total, max: marks.max })}
        </span>
      </div>
      <p className="text-sm">{bands[marks.band] ?? ""}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {marks.criteria.map((c) => {
          const key = keyOf(c.name);
          return (
            <li key={c.name} className="rounded-xl border border-white/15 bg-white/5 p-3">
              <p className="flex justify-between gap-2 text-sm font-semibold">
                <span>{key ? t(`crit.${key}`) : c.name}</span>
                <span aria-label={`${c.score}/5`}>
                  {"★".repeat(c.score)}
                  <span className="opacity-30">{"★".repeat(5 - c.score)}</span>
                </span>
              </p>
              <p className="mt-1 text-sm text-[var(--z-soft)]" dir={ar ? "rtl" : "ltr"}>
                {say(c)}
              </p>
            </li>
          );
        })}
      </ul>
      {marks.fixes.length > 0 && (
        <div>
          <p className="text-sm font-semibold">{t("fixes")}</p>
          <ul className="mt-1 flex flex-col gap-1 text-sm" dir="ltr">
            {marks.fixes.map((f) => (
              <li key={`${f.wrong}>${f.right}`}>
                <s className="opacity-70">{f.wrong}</s> → <b>{f.right}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {marks.better && (
        <div>
          <p className="text-sm font-semibold">{t("better")}</p>
          <p className="mt-1 text-sm whitespace-pre-line" dir="ltr">
            {marks.better}
          </p>
        </div>
      )}
      <p className="text-sm">
        <b>{t("next")}:</b> <span dir={ar ? "rtl" : "ltr"}>{say(marks.summary)}</span>
      </p>
    </div>
  );
}
