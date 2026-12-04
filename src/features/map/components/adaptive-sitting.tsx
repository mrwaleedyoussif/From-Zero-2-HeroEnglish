import { getTranslations } from "next-intl/server";
import { picks } from "@/features/mocks/schema";
import { formatDate } from "@/lib/i18n-names";
import { ADAPTIVE_LENGTH } from "../adaptive";
import { adaptiveSittings } from "../adaptive-attempts";
import { adaptivePool } from "../adaptive-pool";
import type { MapSubject } from "../pack";
import { AdaptiveQuestion } from "./adaptive-question";
import { AdaptiveResult } from "./adaptive-result";
import { StartAdaptive } from "./start-adaptive";

/**
 * The adaptive test of one subject for one learner: what to know before starting, then one
 * question at a time, then the result (with earlier results under it).
 */
export async function AdaptiveSitting({
  studentId,
  subject,
  grade,
  locale,
}: {
  studentId: string;
  subject: MapSubject;
  grade: number;
  locale: string;
}) {
  const t = await getTranslations("Map");
  const { sittings } = await adaptiveSittings(studentId, subject);
  const open = sittings.find((s) => !s.finished_at);
  if (open) {
    const pool = await adaptivePool(open.subject);
    const q = open.current ? pool.question.get(open.current) : undefined;
    return (
      <AdaptiveQuestion
        key={open.current}
        attemptId={open.id}
        total={ADAPTIVE_LENGTH}
        question={
          q
            ? {
                id: q.id,
                n: open.items.length + 1,
                stem: q.stem,
                options: q.options,
                pick: picks(q.answer),
                text: pool.text.get(q.id),
              }
            : null
        }
      />
    );
  }
  const done = sittings.filter((s) => s.finished_at);
  const last = done[0];
  return (
    <>
      {last && <AdaptiveResult attempt={last} pool={await adaptivePool(last.subject)} />}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-bold">{t("adaptive.before")}</h2>
        <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">
          <li>{t("adaptive.rule1", { n: ADAPTIVE_LENGTH })}</li>
          <li>{t("adaptive.rule2")}</li>
          <li>{t("adaptive.rule3")}</li>
          <li>{t("adaptive.rule4")}</li>
        </ul>
        <div>
          <StartAdaptive subject={subject} grade={grade} again={!!last} />
        </div>
      </section>
      {done.length > 1 && (
        <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-lg font-bold">{t("adaptive.earlier")}</h2>
          <ul className="flex flex-col gap-1 text-sm" data-adaptive-earlier={done.length}>
            {done.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap justify-between gap-2 border-b border-border py-1"
              >
                <span>
                  {formatDate((s.finished_at ?? s.created_at).slice(0, 10), locale)} ·{" "}
                  {t("grade", { n: s.grade })}
                </span>
                <span className="font-semibold">
                  {t("adaptive.ritShort", { rit: s.rit ?? 0 })} ·{" "}
                  {t("adaptive.right", { right: s.score ?? 0, total: s.items.length })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
