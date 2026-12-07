import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { groupLessons, lessonTitle } from "../lessons";
import type { UnitCard } from "../queries";
import { recommendUnit } from "../recommend-actions";
import { LEVELS } from "../schema";
import { GiveWhen as When } from "./give-when";

const chip = (on: boolean) =>
  `rounded-full border px-3 py-1 text-sm font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`;
const box =
  "flex min-h-11 items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2";

/**
 * Choosing a lesson for a student, one tap at a time: the level, then the unit, then a tick
 * beside each lesson to give. A course whose units are single pieces lists them under the level.
 */
export async function GiveUnits({
  cards,
  level,
  unit,
  href,
  hidden,
}: {
  cards: UnitCard[];
  level?: string;
  unit?: string;
  /** This page with the level and unit chosen so far. */
  href: (level?: string, unit?: string) => string;
  /** The class and the student the work goes to. */
  hidden: ReactNode;
}) {
  const t = await getTranslations("GiveWork");
  const tu = await getTranslations("Units");
  const levels = LEVELS.filter((l) => cards.some((c) => c.level === l));
  const at = levels.find((l) => l === level) ?? (levels.length === 1 ? levels[0] : undefined);
  const groups = groupLessons(cards.filter((c) => c.level === at));
  const units = groups.flatMap((g) => ("lessons" in g ? [g] : []));
  const singles = groups.flatMap((g) => ("lessons" in g ? [] : [g]));
  const open = units.find((g) => g.key === unit) ?? (units.length === 1 ? units[0] : undefined);
  const picks = [
    ...singles.map((c) => ({ id: c.id, label: `${c.unit}. ${c.title}` })),
    ...(open?.lessons ?? []).map((c) => ({
      id: c.id,
      label: c.lessonOf?.test
        ? tu("unitTest")
        : `${tu("lessonN", { n: c.lessonOf?.lesson ?? 0 })} · ${lessonTitle(c.title)}`,
    })),
  ];

  return (
    <>
      <nav aria-label={t("level")} className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{t("step.level")}</span>
        {levels.map((l) => (
          <Link key={l} href={href(l)} data-give-level={l} className={chip(l === at)}>
            {l}
          </Link>
        ))}
      </nav>
      {at && units.length > 0 && (
        <nav aria-label={t("kinds.unit")} className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{t("step.unit")}</span>
          {units.map((g) => (
            <Link
              key={g.key}
              href={href(at, g.key)}
              data-give-unit={g.key}
              className={chip(g.key === open?.key)}
            >
              {tu("unitN", { n: g.of.unit })}
              {g.of.title ? ` · ${g.of.title}` : ""}
            </Link>
          ))}
        </nav>
      )}
      {picks.length > 0 && (
        <ActionForm
          action={recommendUnit}
          className="flex flex-col gap-3"
          successMessage="recommended"
        >
          {hidden}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">{t("step.lesson")}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {picks.map((p) => (
                <label key={p.id} className={box}>
                  <input
                    type="checkbox"
                    name="unit"
                    value={p.id}
                    data-give-pick={p.id}
                    className="size-5"
                  />
                  <span dir="ltr">{p.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <When lesson={false} />
          <Button type="submit" className="self-start" data-give-send>
            {t("send")}
          </Button>
        </ActionForm>
      )}
    </>
  );
}
