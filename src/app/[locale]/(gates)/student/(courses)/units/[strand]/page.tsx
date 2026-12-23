import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { StageLinks } from "@/features/age-groups/components/stage-links";
import { isGroup } from "@/features/age-groups/groups";
import { CATALOG } from "@/features/departments/catalog";
import { LevelRoad } from "@/features/units/components/level-road";
import { UnitGroups } from "@/features/units/components/unit-group";
import { RecommendButton, RecommendUnit } from "@/features/units/components/recommend-unit";
import { strandUnits } from "@/features/units/queries";
import { isMapStrand, mayOpenStrand } from "@/features/units/access";
import { LEVELS } from "@/features/units/schema";
import { redirect } from "@/i18n/navigation";
import { canSomewhere } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";

const STEP_BOOKLETS = ["SG", "SR", "SL", "SC"];
import "@/features/units/components/units.css";

const HUES = ["green", "teal", "blue", "violet", "pink", "rose", "orange", "amber"] as const;

/** A course's units, level by level, in the order their author gave them. */
export default async function UnitsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/student/units/[strand]">) {
  const { locale, strand } = await params;
  const { recommend, class: classId, at, stage: asked } = await searchParams;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "learning:self", "page.student.units");
  if (!/^[A-Z]{1,8}$/.test(strand) || !(await mayOpenStrand(actor, strand))) notFound();
  // MAP practice has its own page, by grade.
  if (isMapStrand(strand)) redirect({ href: "/student/map", locale });
  const t = await getTranslations("Units");
  const td = await getTranslations("Departments");
  const ts = await getTranslations("Step");
  const department = Object.values(CATALOG)
    .flat()
    .find((d) => d.strand === strand);
  // General English is divided into three stages; staff may look at one at a time.
  const staff = department?.division === "general" && (await canSomewhere(actor, "content:view"));
  const stage = staff && isGroup(asked) ? asked : undefined;
  const units = await strandUnits(actor, strand, stage);
  const done = units.filter((u) => u.done).length;
  const lessons = units.some((u) => u.lessonOf);
  // Where to carry on: the first lesson or unit that is open and not finished.
  // Coming back from a lesson ("where you are"), the list opens at that lesson's unit instead.
  const current = (
    units.find((u) => u.id === at) ??
    units.find((u) => !u.done && !u.locked) ??
    units[0]
  )?.id;
  const mayRecommend = !actor.viewAs && (await canSomewhere(actor, "lessons:assign"));
  const mayAssign = mayRecommend && (await canSomewhere(actor, "gate:teacher"));
  const levels = LEVELS.filter((level) => units.some((u) => u.level === level));
  const here = `/student/units/${strand}`;

  return (
    <>
      <PageHeader
        title={
          STEP_BOOKLETS.includes(strand)
            ? `${td("names.step")} · ${ts(`booklets.${strand}`)}`
            : department
              ? td(`names.${department.key}`)
              : strand
        }
        description={t(lessons ? "listIntroLessons" : "listIntro", { done, total: units.length })}
        actions={
          mayRecommend && units.length > 0 ? (
            <RecommendButton here={here} label={t("recommend.courseOpen")} />
          ) : undefined
        }
      />
      {staff && <StageLinks here={here} stage={stage} />}
      {mayRecommend && recommend && (
        <RecommendUnit
          actor={actor}
          course={{ strand, levels }}
          here={here}
          classId={typeof classId === "string" ? classId : undefined}
        />
      )}
      {mayRecommend && (
        <p
          data-recommend-hint
          className="rounded-xl border border-border bg-muted px-4 py-3 text-sm font-semibold"
        >
          {t("recommend.hint")}
        </p>
      )}
      {units.length === 0 && <p className="text-muted-foreground">{t("none")}</p>}
      <LevelRoad
        current={units.find((u) => u.id === current)?.level}
        stops={levels.map((level) => {
          const mine = units.filter((u) => u.level === level);
          return {
            level,
            done: mine.filter((u) => u.done).length,
            total: mine.length,
            locked: mine.every((u) => u.locked),
          };
        })}
      />
      {levels.map((level, i) => (
        <section
          key={level}
          data-level={level}
          id={`level-${level.replace("+", "P")}`}
          data-hue={HUES[i % HUES.length]}
          className="unit-panel flex scroll-mt-24 flex-col gap-4 rounded-2xl p-5"
        >
          <h2 className="flex items-center gap-3 text-lg font-bold">
            <span className="unit-chip rounded-full px-3 py-1 text-base font-extrabold">
              {level}
            </span>
            {t("level", { level })}
          </h2>
          <UnitGroups
            strand={strand}
            units={units.filter((u) => u.level === level)}
            current={current}
            assign={mayAssign}
          />
        </section>
      ))}
    </>
  );
}
