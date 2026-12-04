import { ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { AdaptiveSitting } from "@/features/map/components/adaptive-sitting";
import { MAP_GRADES, MAP_STRAND, MAP_SUBJECTS } from "@/features/map/pack";
import { mayOpenStrand } from "@/features/units/access";
import { Link } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/guard";
import "@/features/units/components/units.css";

export const maxDuration = 30;

/** The adaptive MAP practice test of one subject: harder after a right answer, easier after a wrong one. */
export default async function MapAdaptivePage({
  params,
  searchParams,
}: PageProps<"/[locale]/student/map/adaptive/[subject]">) {
  const { locale, subject: asked } = await params;
  const wanted = Number((await searchParams).grade);
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "learning:self", "page.student.map");
  const subject = MAP_SUBJECTS.find((s) => s === asked);
  if (!subject || !(await mayOpenStrand(actor, MAP_STRAND.reading))) notFound();
  const grade = MAP_GRADES.find((g) => g === wanted) ?? MAP_GRADES[0];
  const t = await getTranslations("Map");
  return (
    <>
      <PageHeader
        title={t("adaptive.pageTitle", { subject: t(`subjects.${subject}`), grade })}
        description={t("adaptive.intro")}
        actions={
          <Link
            href={`/student/map?grade=${grade}`}
            className="inline-flex min-h-10 items-center gap-1 rounded-full border border-white/30 px-4 text-sm font-semibold hover:bg-white/10"
          >
            <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
            {t("back")}
          </Link>
        }
      />
      <AdaptiveSitting
        studentId={actor.effective.id}
        subject={subject}
        grade={grade}
        locale={locale}
      />
    </>
  );
}
