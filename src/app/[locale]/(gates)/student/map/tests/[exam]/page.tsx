import { ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { loadMock } from "@/features/mocks/attempts";
import { MockSitting } from "@/features/mocks/components/mock-sitting";
import { isMapMock } from "@/features/mocks/schema";
import { mayOpenExam } from "@/features/units/access";
import { Link } from "@/i18n/navigation";
import { requirePermission } from "@/lib/auth/guard";

export const maxDuration = 30;

/** One MAP Growth practice test: 43 questions with no clock, then the result by goal area. */
export default async function MapTestPage({
  params,
}: PageProps<"/[locale]/student/map/tests/[exam]">) {
  const { locale, exam } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "learning:self", "page.student.map");
  if (!isMapMock(exam) || !(await mayOpenExam(actor, exam))) notFound();
  const mock = await loadMock(exam);
  if (!mock) notFound();
  const t = await getTranslations("Map");
  const grade = /-G(\d)-/.exec(mock.id)?.[1] ?? "3";
  return (
    <>
      <PageHeader
        title={mock.title}
        description={t("testIntro")}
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
      <MockSitting mock={mock} studentId={actor.effective.id} />
    </>
  );
}
