import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { finishedSitting } from "@/features/free-placement/attempts";
import { Feedback } from "@/features/free-placement/components/feedback";
import { FreeShell } from "@/features/free-placement/components/free-shell";
import { PrintButton } from "@/features/free-placement/components/print-button";
import { ResultView } from "@/features/free-placement/components/result-view";
import { StartLevel } from "@/features/free-placement/components/start-level";
import { startChoice } from "@/features/free-placement/start-level";
import { Review } from "@/features/free-placement/components/review";
import { TasksPanel } from "@/features/free-placement/components/tasks-panel";
import { itemContents } from "@/features/free-placement/pool";
import { Link } from "@/i18n/navigation";
import { getActor } from "@/lib/auth/session";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

/** Public: a finished test's result. Whoever holds the link can open it again. */
export default async function FreePlacementResultPage({
  params,
}: PageProps<"/[locale]/placement/result/[id]">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const sitting = await finishedSitting(id);
  if (!sitting?.result) notFound();
  const t = await getTranslations("FreeTest");
  const contents = await itemContents(sitting.items.map((i) => i.id));
  const canDo = new Map([...contents].map(([key, c]) => [key, c.can_do]));
  const member = !!(await getActor());
  const choice = await startChoice(sitting.id);
  const pill =
    "inline-flex min-h-11 items-center rounded-full border border-white/25 bg-[#1b3157] px-5 font-semibold text-white outline-none hover:bg-[#274472] focus-visible:ring-2 focus-visible:ring-white";
  return (
    <FreeShell wide>
      <ResultView result={sitting.result} listening={sitting.listening} length={sitting.length} />
      {choice && <StartLevel choice={choice} />}
      <Feedback result={sitting.result} canDo={canDo} />
      <TasksPanel attempt={sitting.id} />
      <Review asked={sitting.items} contents={contents} locale={locale} />
      <div className="fp-noprint flex flex-wrap items-center gap-3">
        <PrintButton label={t("result.print")} className={pill} />
        <Link href="/placement" className={pill} data-free-again>
          {t("result.again")}
        </Link>
        {member ? (
          <Link href="/home" className={pill} data-free-courses>
            {t("toCourses")}
          </Link>
        ) : (
          <Link href="/" className={pill}>
            {t("result.home")}
          </Link>
        )}
      </div>
      <p className="fp-noprint text-sm text-[var(--z-soft)]">{t("result.keep")}</p>
    </FreeShell>
  );
}
