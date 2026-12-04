import { getTranslations } from "next-intl/server";
import { Rich } from "@/components/rich";
import { bandOf, goalTally } from "../adaptive";
import type { AdaptiveAttempt } from "../adaptive-attempts";
import type { Pool } from "../adaptive-pool";
import { MAP_GOALS } from "../pack";
import { AdaptivePath } from "./adaptive-path";

/** After an adaptive test: the practice RIT, each goal area, how it moved, every question. */
export async function AdaptiveResult({ attempt, pool }: { attempt: AdaptiveAttempt; pool: Pool }) {
  const t = await getTranslations("Map");
  const tm = await getTranslations("Mocks");
  const asked = attempt.items;
  const rit = attempt.rit ?? 0;
  const low = rit - ((rit - 1) % 10);
  const band = { low, high: low + 9 };
  const right = asked.filter((a) => a.right).length;
  const said = (options: Record<string, string>, letters: string) =>
    letters
      .split(",")
      .map((l) => `${l.toUpperCase()}. ${options[l] ?? ""}`)
      .join(" · ");
  return (
    <div className="flex flex-col gap-5" data-adaptive-result={rit}>
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <p className="text-3xl font-extrabold">{t("adaptive.rit", { rit })}</p>
        <p className="font-semibold">
          {t("adaptive.band", { low: band.low, high: band.high })} ·{" "}
          {t("adaptive.right", { right, total: asked.length })}
        </p>
        <ul className="grid gap-2 sm:grid-cols-3">
          {goalTally(asked, MAP_GOALS[attempt.subject]).map((g) => (
            <li key={g.goal} className="rounded-xl border border-border bg-background p-3">
              <p className="text-sm text-muted-foreground">{tm(`goals.${g.goal}`)}</p>
              <p className="text-xl font-bold" data-goal-score={g.goal}>
                {g.right} / {g.total}
              </p>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">{t("adaptive.note")}</p>
      </section>
      <section className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-lg font-bold">{t("adaptive.path")}</h2>
        <p className="text-sm text-muted-foreground">{t("adaptive.pathHelp")}</p>
        <AdaptivePath asked={asked} label={t("adaptive.path")} />
      </section>
      <details className="rounded-2xl border border-border bg-card p-5">
        <summary className="cursor-pointer text-lg font-bold">{t("adaptive.review")}</summary>
        <ol className="mt-4 flex flex-col gap-3">
          {asked.map((a, i) => {
            const q = pool.question.get(a.id);
            const text = pool.text.get(a.id);
            if (!q) return null;
            return (
              <li
                key={a.id}
                data-review={a.id}
                data-right={a.right}
                className="rounded-xl border border-border bg-background p-3 text-sm"
              >
                <p className="text-xs text-muted-foreground">
                  {t("band", { band: `${bandOf(a.level).low}–${bandOf(a.level).high}` })}
                  {text ? ` · ${text.title}` : ""}
                </p>
                <p dir="ltr" className="text-start font-semibold whitespace-pre-line">
                  {i + 1}. <Rich text={q.stem} />
                </p>
                <p dir="ltr" className="text-start">
                  {a.right ? "✓" : "✗"} {tm("yours")}: {said(q.options, a.choice)}
                  {!a.right && (
                    <strong>
                      {" "}
                      · {tm("correct")}: {said(q.options, q.answer)}
                    </strong>
                  )}
                </p>
              </li>
            );
          })}
        </ol>
      </details>
    </div>
  );
}
