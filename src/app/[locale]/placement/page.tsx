import { Compass } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { currentSitting } from "@/features/free-placement/attempts";
import { FreeShell } from "@/features/free-placement/components/free-shell";
import { lastAge } from "@/features/free-placement/placed";
import { StartForm } from "@/features/free-placement/components/start-form";
import { bankPool, freeSettings } from "@/features/free-placement/pool";
import { needsPlacement } from "@/features/free-placement/required";
import { signedUp } from "@/features/free-placement/signed";
import { Link } from "@/i18n/navigation";
import { getActor } from "@/lib/auth/session";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";

/** The free placement test's front page. It costs nothing, but only people who signed up take it. */
export default async function FreePlacementPage({ params }: PageProps<"/[locale]/placement">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("FreeTest");
  const settings = await freeSettings();
  const ready = settings.open && (await bankPool(settings.levelTests).catch(() => [])).length > 0;
  const signed = await signedUp();
  const sitting = ready && signed ? await currentSitting() : null;
  // Someone who has just signed up lands here; they may go straight to their courses.
  const actor = await getActor();
  const member = !!actor;
  // A learner with no level yet must take the test: no way round it to the courses.
  const mustTake = !!actor && (await needsPlacement(actor));
  const underWay =
    sitting && !sitting.finishedAt
      ? { n: sitting.items.length + 1, total: sitting.length }
      : undefined;

  return (
    <FreeShell>
      <section
        className="z2h-auth z2h-rise rounded-3xl p-5 sm:p-6"
        data-tone="violet"
        data-free-home
      >
        <div className="mb-4 flex items-center gap-4">
          <span
            aria-hidden
            className="z2h-auth-icon flex size-14 shrink-0 items-center justify-center rounded-2xl"
          >
            <Compass className="size-7" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold">{t("title")}</h1>
            <p className="text-[var(--z-soft)]">{t("lead")}</p>
          </div>
        </div>
        {!ready ? (
          <p className="font-semibold" data-free-closed>
            {t("closed")}
          </p>
        ) : !signed ? (
          <div className="flex flex-col items-start gap-3" data-free-signup>
            <p className="font-semibold">{t("signUpFirst")}</p>
            <Link
              href={{ pathname: "/", query: { join: "1" } }}
              className="inline-flex min-h-12 items-center rounded-full bg-[#fcd34d] px-6 font-bold text-[#0e223d]"
            >
              {t("signUp")}
            </Link>
            <Link href="/" className="text-sm underline underline-offset-4">
              {t("signIn")}
            </Link>
          </div>
        ) : (
          <>
            <ul className="mb-5 flex list-disc flex-col gap-1.5 ps-5 text-[var(--z-soft)]">
              {(["p1", "p2", "p3", "p4"] as const).map((k) => (
                <li key={k}>{t(`points.${k}`)}</li>
              ))}
            </ul>
            <StartForm underWay={underWay} lastAge={actor ? await lastAge(actor.real.id) : null} />
            {sitting?.finishedAt && (
              <p className="mt-4 text-sm">
                <Link
                  href={`/placement/result/${sitting.id}`}
                  className="underline underline-offset-4"
                >
                  {t("lastResult")}
                </Link>
              </p>
            )}
          </>
        )}
        {member && !mustTake && (
          <p className="mt-4 text-sm">
            <Link href="/home" className="underline underline-offset-4" data-free-skip>
              {t("skip")}
            </Link>
          </p>
        )}
      </section>
    </FreeShell>
  );
}
