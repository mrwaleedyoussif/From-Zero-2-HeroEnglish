import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { LinkSession } from "@/features/auth/components/link-session";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { Entry } from "@/features/home/components/entry";
import { HomeExperience } from "@/features/home/components/home-experience";
import { HOME_KEYS, type HomeCopy } from "@/features/home/copy";
import { LearnerForm } from "@/features/learners/components/learner-form";
import { learnersOpen } from "@/features/learners/general";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getActor } from "@/lib/auth/session";
import { schoolCodeSchema } from "@/lib/auth/student-identity";

const knownErrors = ["link_invalid", "no_account", "use_username", "google_unavailable"] as const;

async function copyFor(locale: "en" | "ar"): Promise<HomeCopy> {
  const t = await getTranslations({ locale, namespace: "Home" });
  return Object.fromEntries(HOME_KEYS.map((k) => [k, t(k)])) as HomeCopy;
}

/**
 * The only page for people who are not signed in: one form for everyone. After it, /home shows
 * each person what they are allowed to use (a learner without a level takes the test first).
 */
export default async function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const { join, link, error, school } = await searchParams;
  // An invitation link still has to be exchanged here, whoever is signed in on this browser.
  if (link !== "1" && (await getActor())) redirect({ href: "/home", locale });
  const other = locale === "ar" ? "en" : "ar";
  const texts = {
    main: { lang: locale, copy: await copyFor(locale) },
    other: { lang: other, copy: await copyFor(other) },
  } as const;
  const open = learnersOpen();
  const closed = <p className="font-semibold">{texts.main.copy.signUpClosed}</p>;
  const known = knownErrors.find((e) => e === error);
  // Older login cards open the page with their school's code already filled in.
  const code = schoolCodeSchema.safeParse(school);
  const tAuth = await getTranslations({ locale, namespace: "Auth" });

  return (
    <HomeExperience
      texts={texts}
      controls={
        <>
          <AppNav />
          <LocaleSwitcher />
          <ThemeToggle />
        </>
      }
    >
      <Entry
        texts={texts}
        startOn={join === "1" ? "signUp" : "signIn"}
        signIn={
          <div className="flex flex-col gap-4">
            {known && (
              <p role="alert" className="text-sm text-destructive">
                {tAuth(`errors.${known}`)}
              </p>
            )}
            <LinkSession fromLink={link === "1"} />
            <SignInForm defaultSchool={code.success ? code.data : undefined} />
          </div>
        }
        signUp={open ? <LearnerForm /> : closed}
      />
    </HomeExperience>
  );
}
