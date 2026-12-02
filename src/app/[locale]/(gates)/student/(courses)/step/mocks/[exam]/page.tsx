import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { loadMock } from "@/features/mocks/attempts";
import { MockSitting } from "@/features/mocks/components/mock-sitting";
import { isMapMock } from "@/features/mocks/schema";
import { mayOpenMocks } from "@/features/units/access";
import { requirePermission } from "@/lib/auth/guard";

// Marking an exam reads and writes one row: well inside a request's time.
export const maxDuration = 30;

/** One mock exam: its instructions, the timed sitting section by section, then the result. */
export default async function MockPage({
  params,
}: PageProps<"/[locale]/student/step/mocks/[exam]">) {
  const { locale, exam } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "learning:self", "page.student.mocks");
  if (isMapMock(exam) || !(await mayOpenMocks(actor))) notFound();
  const mock = await loadMock(exam);
  if (!mock) notFound();
  const t = await getTranslations("Mocks");
  return (
    <>
      <PageHeader
        title={`${mock.title} · ${t(`set${mock.set}`)}`}
        description={mock.band ? t("band", { band: mock.band }) : undefined}
      />
      <MockSitting mock={mock} studentId={actor.effective.id} />
    </>
  );
}
