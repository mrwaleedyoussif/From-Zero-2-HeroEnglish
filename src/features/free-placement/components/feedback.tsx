import { getTranslations } from "next-intl/server";
import { LEVELS, levelName } from "../levels";
import type { Summary } from "../result";

/**
 * Feedback in words: what the level means, the strongest and weakest skills with a tip for
 * each weak one, and the bank's own "can do" lines for what to practise next and what is
 * already there.
 */
export async function Feedback({
  result,
  canDo,
}: {
  result: Summary;
  canDo: ReadonlyMap<string, string>;
}) {
  const t = await getTranslations("FreeTest");
  const names = (skills: readonly string[]) => skills.map((s) => t(`skills.${s}`)).join(" · ");
  const lines = (ids: readonly string[]) => ids.flatMap((id) => canDo.get(id) ?? []);
  const practise = lines(result.practise);
  const can = lines(result.can);
  const next = levelName(Math.min(LEVELS.length - 1, result.level + 1));
  return (
    <section className="z2h-auth rounded-3xl p-5 sm:p-6" data-tone="mint" data-free-feedback>
      <h2 className="mb-3 text-xl font-extrabold">{t("feedback.title")}</h2>
      <p className="text-lg font-semibold text-[#f6dc9c]">
        {t("feedback.youAre", { level: levelName(result.level) })}
      </p>
      <p className="mt-1">{t(`about.${LEVELS[result.level] ?? "A1"}`)}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/15 bg-white/5 p-4" data-free-strong>
          <h3 className="font-bold text-[#4ade9c]">🌟 {t("feedback.strong")}</h3>
          <p className="mt-1">
            {result.strong.length ? names(result.strong) : t("feedback.balanced")}
          </p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/5 p-4" data-free-weak>
          <h3 className="font-bold text-[#ffa45c]">🎯 {t("feedback.weak")}</h3>
          <p className="mt-1">{result.weak.length ? names(result.weak) : t("feedback.balanced")}</p>
        </div>
      </div>
      {result.weak.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {result.weak.map((skill) => (
            <li key={skill} data-skill={skill} className="rounded-2xl border border-white/15 p-3">
              <strong style={{ color: "var(--skill)" }}>{t(`skills.${skill}`)}: </strong>
              {t(`tips.${skill}`)}
            </li>
          ))}
        </ul>
      )}

      {practise.length > 0 && (
        <>
          <h3 className="mt-5 font-bold">{t("feedback.practise")}</h3>
          <ul lang="en" dir="ltr" className="mt-1 list-disc ps-5 text-start" data-free-practise>
            {practise.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {can.length > 0 && (
        <>
          <h3 className="mt-5 font-bold">{t("feedback.can")}</h3>
          <ul lang="en" dir="ltr" className="mt-1 list-disc ps-5 text-start">
            {can.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-5 font-semibold">
        {result.level >= LEVELS.length - 1
          ? t("feedback.top")
          : t("feedback.next", { level: levelName(result.level), next })}
      </p>
      <p className="mt-3 text-sm text-[var(--z-soft)]">{t("feedback.note")}</p>
    </section>
  );
}
