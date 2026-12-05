import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { currentSitting, publicQuestion, secondsLeft } from "@/features/free-placement/attempts";
import { timeUp } from "@/features/free-placement/finish";
import { FreeShell } from "@/features/free-placement/components/free-shell";
import { signedUp } from "@/features/free-placement/signed";
import { Runner } from "@/features/free-placement/components/runner";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";

/** For people who signed up: the test under way on this browser, at the question it had reached. */
export default async function FreePlacementTestPage({
  params,
}: PageProps<"/[locale]/placement/test">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (!(await signedUp())) return redirect({ href: "/placement", locale });
  const sitting = await currentSitting();
  if (!sitting) return redirect({ href: "/placement", locale });
  if (sitting.finishedAt) return redirect({ href: `/placement/result/${sitting.id}`, locale });
  if (secondsLeft(sitting) <= 0) {
    // Came back after the clock ran out: the test ends with the answers given so far.
    const ended = await timeUp(sitting);
    const href = "done" in ended ? `/placement/result/${ended.done}` : "/placement";
    return redirect({ href, locale });
  }
  const question = await publicQuestion(sitting);
  if (!question) return redirect({ href: "/placement", locale });
  return (
    <FreeShell>
      <Runner first={question} />
    </FreeShell>
  );
}
