import { getTranslations } from "next-intl/server";
import { LEVELS, levelName, SKILLS } from "../levels";
import type { Summary } from "../result";
import { Ring } from "./ring";

/**
 * The result in colourful circles: the level, the overall score, then one circle per skill in
 * the skill's own colour, and a strip showing where the taker stands from A1 to C2.
 */
export async function ResultView({
  result,
  listening,
  length,
}: {
  result: Summary;
  listening: boolean;
  length: number;
}) {
  const t = await getTranslations("FreeTest");
  const level = levelName(result.level);
  return (
    <section
      className="z2h-auth rounded-3xl p-5 sm:p-6"
      data-tone="violet"
      data-free-result={level}
    >
      <h1 className="mb-4 text-center text-2xl font-extrabold">{t("result.title")}</h1>
      <div className="flex flex-wrap items-center justify-center gap-6">
        <Ring
          value={((result.level + 1) / LEVELS.length) * 100}
          main="level"
          size="size-40"
          label={`${t("result.level")}: ${level}`}
        >
          <span className="text-sm text-[var(--z-soft)]">{t("result.level")}</span>
          <strong dir="ltr" className="text-5xl font-extrabold text-white">
            {level}
          </strong>
        </Ring>
        <Ring
          value={result.score}
          main="overall"
          size="size-40"
          index={1}
          label={`${t("result.overall")}: ${result.score} ${t("result.outOf100")}`}
        >
          <span className="text-sm text-[var(--z-soft)]">{t("result.overall")}</span>
          <strong dir="ltr" className="text-5xl font-extrabold text-[#f6dc9c]" data-free-score>
            {result.score}
          </strong>
          <span className="text-xs text-[var(--z-soft)]">{t("result.outOf100")}</span>
        </Ring>
      </div>
      <p className="mt-3 text-center text-[var(--z-soft)]" data-free-right>
        {t("result.right", { right: result.right, asked: result.asked })}
      </p>

      {result.asked < length && (
        <p className="mt-2 text-center font-semibold text-[#ffd9a8]" data-free-timeup>
          ⏱ {t("result.timeUp", { asked: result.asked, total: length })}
        </p>
      )}

      <h2 className="mt-6 mb-2 font-bold">{t("result.scaleTitle")}</h2>
      <div className="relative pt-5" dir="ltr">
        <span
          aria-hidden
          className="absolute top-0 -translate-x-1/2 text-lg text-[#fcd34d]"
          style={{ left: `${Math.min(98, Math.max(2, result.score))}%` }}
        >
          ▼
        </span>
        <ol className="grid grid-cols-11 gap-0.5 text-center text-[10px] leading-tight font-bold sm:text-xs">
          {LEVELS.map((_, i) => (
            <li
              key={i}
              aria-current={i === result.level || undefined}
              className={`rounded-md py-1.5 ${i === result.level ? "bg-[#fcd34d] text-[#0e223d]" : "bg-white/10"}`}
            >
              {levelName(i)}
            </li>
          ))}
        </ol>
      </div>

      <h2 className="mt-6 mb-3 font-bold">{t("result.skillsTitle")}</h2>
      <ul className="grid grid-cols-2 justify-items-center gap-4 sm:grid-cols-3">
        {SKILLS.flatMap((skill, i) => {
          const s = result.skills.find((k) => k.skill === skill);
          if (!s) return [];
          return [
            <li
              key={skill}
              className="flex flex-col items-center gap-1 text-center"
              data-skill={skill}
            >
              <Ring
                value={s.score}
                skill={skill}
                index={i + 2}
                label={`${t(`skills.${skill}`)}: ${levelName(s.level)}, ${s.score} ${t("result.outOf100")}`}
              >
                <strong
                  dir="ltr"
                  className="text-3xl font-extrabold"
                  style={{ color: "var(--skill)" }}
                >
                  {levelName(s.level)}
                </strong>
                <span dir="ltr" className="text-sm text-[var(--z-soft)]">
                  {s.score}
                </span>
              </Ring>
              <span className="font-semibold" style={{ color: "var(--skill)" }}>
                {t(`skills.${skill}`)}
              </span>
              <span className="text-xs text-[var(--z-soft)]">
                {t("result.right", { right: s.right, asked: s.asked })}
              </span>
            </li>,
          ];
        })}
      </ul>
      {!listening && <p className="mt-3 text-sm text-[var(--z-soft)]">{t("result.notTested")}</p>}
    </section>
  );
}
