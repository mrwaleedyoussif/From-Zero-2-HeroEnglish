import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { awaitsApproval } from "@/features/free-placement/approval";
import { FreeShell } from "@/features/free-placement/components/free-shell";
import { YourLevel } from "@/features/free-placement/components/your-level";
import { needsPlacement } from "@/features/free-placement/required";
import { placement } from "@/features/units/placed-level";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getActor } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false } };

/** A learner whose lessons the Owner has not opened yet: their result and levels, and a wait. */
export default async function WaitingPage({ params }: PageProps<"/[locale]/placement/waiting">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const actor = await getActor();
  if (!actor) redirect({ href: "/", locale });
  else if (await needsPlacement(actor)) redirect({ href: "/placement", locale });
  else if (!(await awaitsApproval(actor))) redirect({ href: "/home", locale });
  const t = await getTranslations("FreeTest.approval");
  const placed = actor ? await placement(actor.real.id) : null;
  const pill =
    "inline-flex min-h-11 items-center rounded-full border border-white/25 bg-[#1b3157] px-5 font-semibold text-white outline-none hover:bg-[#274472] focus-visible:ring-2 focus-visible:ring-white";
  return (
    <FreeShell>
      {placed ? (
        <YourLevel current={placed.current} start={placed.start} waiting />
      ) : (
        <section className="z2h-auth rounded-3xl p-5 sm:p-6" data-tone="violet" data-no-level>
          <h1 className="text-xl font-extrabold">{t("title")}</h1>
          <p className="mt-2 font-semibold">{t("noTest")}</p>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {placed?.sitting && (
          <Link href={`/placement/result/${placed.sitting}`} className={pill} data-waiting-result>
            {t("result")}
          </Link>
        )}
        <Link href="/placement" className={pill}>
          {t("test")}
        </Link>
        <Link href="/home" className={pill} data-waiting-check>
          {t("check")}
        </Link>
      </div>
    </FreeShell>
  );
}
