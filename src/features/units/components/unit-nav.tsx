import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { lessonTitle } from "../lessons";
import type { UnitCard } from "../queries";
import { FinishUnit } from "./finish-unit";

/** Bottom of a unit: back to the list, and the next lesson once it is open. */
export async function UnitNav({
  strand,
  next,
  lesson = false,
  finish,
}: {
  strand: string;
  next?: UnitCard;
  /** The course is made of lessons (STEP, Phonics), not units. */
  lesson?: boolean;
  /** This unit, when it has nothing to answer: the learner finishes it with a button. */
  finish?: string;
}) {
  const t = await getTranslations("Units");
  // STEP lessons and MAP units carry their number in the title ("1.2 Nouns …", "Grade 3 …").
  const name =
    next &&
    (next.lessonOf
      ? lessonTitle(next.title) || t("unitTest")
      : /^(\d\.\d |Grade \d)/.test(next.title)
        ? next.title
        : `${t("unitN", { n: next.unit })} · ${next.title}`);
  return (
    <nav aria-label={t("unitNav")} className="flex flex-wrap items-center justify-between gap-3">
      <Link
        href={`/student/units/${strand}`}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border-2 border-border bg-card px-5 font-semibold"
      >
        <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("allUnits")}
      </Link>
      {next && !next.locked && (
        <Link
          href={`/student/units/${strand}/${next.id}`}
          data-next-unit={next.id}
          className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-bold text-primary-foreground shadow-md"
        >
          {t(lesson ? "nextLesson" : "nextUnit")}
          <span className="text-sm font-normal opacity-90">{name}</span>
          <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
        </Link>
      )}
      {next?.locked && finish && (
        <FinishUnit
          unitId={finish}
          nextHref={`/student/units/${strand}/${next.id}`}
          label={t(lesson ? "finishAndNextLesson" : "finishAndNext")}
          failed={t("notSaved")}
        />
      )}
      {next?.locked && !finish && (
        <div data-next-locked className="flex flex-col items-end gap-1.5">
          <span
            aria-disabled
            className="inline-flex min-h-12 items-center gap-2 rounded-full border-2 border-dashed border-border bg-muted px-6 text-base font-bold text-muted-foreground"
          >
            <Lock aria-hidden className="size-4" />
            {t(lesson ? "nextLesson" : "nextUnit")}
            <span className="text-sm font-normal">{name}</span>
          </span>
          <p className="text-sm text-muted-foreground">
            {t(lesson ? "finishToOpen" : "finishUnitToOpen")}
          </p>
        </div>
      )}
    </nav>
  );
}
