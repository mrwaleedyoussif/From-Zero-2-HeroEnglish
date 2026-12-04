import { BookOpenText, CircleCheck, ClipboardList, PenLine, TrendingUp } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { ProgressRing } from "@/components/progress-ring";
import { ADAPTIVE_LENGTH } from "@/features/map/adaptive";
import { adaptiveSittings } from "@/features/map/adaptive-attempts";
import { MAP_GOALS, MAP_GRADES, MAP_STRAND, MAP_SUBJECTS } from "@/features/map/pack";
import { mockCards } from "@/features/mocks/list";
import { mayOpenStrand } from "@/features/units/access";
import { strandUnits } from "@/features/units/queries";
import { Link } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/guard";
import "@/features/units/components/units.css";

const LOOK = {
  reading: { icon: BookOpenText, hue: "green" },
  language: { icon: PenLine, hue: "violet" },
} as const;

/**
 * MAP Growth practice: the learner picks a grade, then works on Reading or Language Usage,
 * RIT unit by RIT unit (bands of ten points), and sits the grade's full practice tests.
 */
export default async function MapPage({
  params,
  searchParams,
}: PageProps<"/[locale]/student/map">) {
  const { locale } = await params;
  const asked = Number((await searchParams).grade);
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "learning:self", "page.student.map");
  if (!(await mayOpenStrand(actor, MAP_STRAND.reading))) notFound();
  const t = await getTranslations("Map");
  const tm = await getTranslations("Mocks");
  const grade = MAP_GRADES.find((g) => g === asked) ?? MAP_GRADES[0];
  const [reading, language, tests, adaptive] = await Promise.all([
    strandUnits(actor, MAP_STRAND.reading),
    strandUnits(actor, MAP_STRAND.language),
    mockCards(actor.effective.id, "map"),
    adaptiveSittings(actor.effective.id),
  ]);
  const units = { reading, language };
  const loaded = reading.length + language.length + tests.length > 0;

  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <nav aria-label={t("chooseGrade")} className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t("chooseGrade")}</span>
        {MAP_GRADES.map((g) => (
          <Link
            key={g}
            href={`/student/map?grade=${g}`}
            data-grade={g}
            aria-current={g === grade ? "page" : undefined}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-2 border-border bg-card px-4 font-bold aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            {t("grade", { n: g })}
          </Link>
        ))}
      </nav>
      {!loaded && <p className="text-muted-foreground">{t("notLoaded")}</p>}
      {loaded &&
        MAP_SUBJECTS.map((subject) => {
          const { icon: Icon, hue } = LOOK[subject];
          const strand = MAP_STRAND[subject];
          const mine = units[subject].filter((u) => Math.floor(u.unit / 10) === grade);
          const mocks = tests.filter((c) => c.id.startsWith(`MAP-${strand[1]}-G${grade}-`));
          const sat = adaptive.sittings.filter((a) => a.subject === subject);
          const open = sat.find((a) => !a.finished_at);
          const last = sat.find((a) => a.finished_at);
          return (
            <section
              key={subject}
              data-subject={subject}
              data-hue={hue}
              className="unit-panel flex flex-col gap-4 rounded-2xl p-5"
            >
              <h2 className="flex items-center gap-3 text-lg font-bold">
                <span aria-hidden className="icon-tile size-10 rounded-xl">
                  <Icon className="size-5" />
                </span>
                {t(`subjects.${subject}`)}
              </h2>
              <p className="text-sm text-muted-foreground">
                {MAP_GOALS[subject].map((g) => tm(`goals.${g}`)).join(" · ")}
              </p>
              {adaptive.ready && mocks.length > 0 && (
                <Link
                  href={`/student/map/adaptive/${subject}?grade=${open?.grade ?? grade}`}
                  data-adaptive={subject}
                  className="unit-option flex min-h-20 items-center gap-3 rounded-xl border-2 border-primary/40 p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span aria-hidden className="icon-tile size-12 shrink-0 rounded-xl">
                    <TrendingUp className="size-6" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-lg font-bold">{t("adaptive.title")}</span>
                    <span className="text-sm text-muted-foreground">{t("adaptive.card")}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground">
                    {open
                      ? t("adaptive.underWay", {
                          n: open.items.length + 1,
                          total: ADAPTIVE_LENGTH,
                        })
                      : last
                        ? t("adaptive.last", { rit: last.rit ?? 0 })
                        : t("adaptive.notTaken")}
                  </span>
                </Link>
              )}
              <h3 className="font-bold">{t("units")}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {mine.map((u) => (
                  <li key={u.id}>
                    <Link
                      href={`/student/units/${strand}/${u.id}`}
                      data-unit={u.id}
                      className="unit-option flex min-h-20 items-center gap-3 rounded-xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ProgressRing
                        size={52}
                        value={u.total ? (u.correct / u.total) * 100 : u.done ? 100 : 0}
                        display={u.total ? `${u.correct}/${u.total}` : String(u.unit % 10)}
                        label={t("rit", { n: u.unit % 10 })}
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold">{t("rit", { n: u.unit % 10 })}</span>
                        <span className="text-sm text-muted-foreground">
                          {t("band", { band: /\(([^)]+)\)\s*$/.exec(u.title)?.[1] ?? "" })}
                        </span>
                      </span>
                      {u.done && (
                        <CircleCheck
                          aria-label={t("done")}
                          className="size-6 shrink-0 text-success"
                        />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
              <h3 className="font-bold">{t("tests")}</h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {mocks.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/student/map/tests/${c.id}`}
                      data-mock={c.id}
                      className="unit-option flex min-h-20 items-center gap-3 rounded-xl p-3"
                    >
                      <ClipboardList aria-hidden className="size-6 shrink-0" />
                      <span className="flex flex-col">
                        <span className="font-semibold">{t("test", { set: c.set })}</span>
                        <span className="text-sm text-muted-foreground">
                          {c.inProgress
                            ? tm("underWay")
                            : c.best !== null
                              ? t("best", { n: c.best })
                              : tm("notTaken")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
    </>
  );
}
