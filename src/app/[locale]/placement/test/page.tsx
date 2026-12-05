import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { currentSitting, publicQuestion } from "@/features/free-placement/attempts";
import { FreeShell } from "@/features/free-placement/components/free-shell";
import { Runner } from "@/features/free-placement/components/runner";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";

/** Public: the test under way on this browser, at the question it had reached. */
export default async function FreePlacementTestPage({
  params,
}: PageProps<"/[locale]/placement/test">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const sitting = await currentSitting();
  if (!sitting) return redirect({ href: "/placement", locale });
  if (sitting.finishedAt) return redirect({ href: `/placement/result/${sitting.id}`, locale });
  const question = await publicQuestion(sitting);
  if (!question) return redirect({ href: "/placement", locale });
  return (
    <FreeShell>
      <Runner first={question} />
    </FreeShell>
  );
}
