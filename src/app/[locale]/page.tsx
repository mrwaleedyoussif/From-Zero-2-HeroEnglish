import { getTranslations, setRequestLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { PublicSidebar } from "@/components/public-sidebar";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { StaffLoginForm } from "@/features/auth/components/staff-login-form";
import { StudentLoginForm } from "@/features/auth/components/student-login-form";
import { Entry } from "@/features/home/components/entry";
import { HomeExperience } from "@/features/home/components/home-experience";
import { HOME_KEYS, type HomeCopy } from "@/features/home/copy";
import { LearnerForm } from "@/features/learners/components/learner-form";
import { learnersOpen } from "@/features/learners/general";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getActor } from "@/lib/auth/session";

async function copyFor(locale: "en" | "ar"): Promise<HomeCopy> {
  const t = await getTranslations({ locale, namespace: "Home" });
  return Object.fromEntries(HOME_KEYS.map((k) => [k, t(k)])) as HomeCopy;
}

/**
 * Public front door: sign in or sign up, nothing else. Someone already signed in goes on to their
 * own pages (/home picks them: the placement test first for a learner without a level).
 */
export default async function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  if (await getActor()) redirect({ href: "/home", locale });
  const other = locale === "ar" ? "en" : "ar";
  const texts = {
    main: { lang: locale, copy: await copyFor(locale) },
    other: { lang: other, copy: await copyFor(other) },
  } as const;
  const open = learnersOpen();
  const closed = <p className="font-semibold">{texts.main.copy.signUpClosed}</p>;
  const { join } = await searchParams;
  const tAuth = await getTranslations({ locale, namespace: "Auth" });

  return (
    <HomeExperience
      texts={texts}
      sidebar={<PublicSidebar />}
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
        startOn={join === "1" && open ? "signUp" : "signIn"}
        forms={{
          student: <StudentLoginForm />,
          // Learners sign in with the username and password they got at sign-up.
          learner: <StudentLoginForm />,
          // Andalus staff (and the Owner) by email; everyone else by username.
          staff: (
            <div className="flex flex-col gap-6">
              <StaffLoginForm />
              <div className="flex flex-col gap-3 border-t pt-4" data-staff-username>
                <p className="text-sm font-semibold">{tAuth("staffUsername")}</p>
                <StudentLoginForm />
              </div>
            </div>
          ),
          signUp: open ? <LearnerForm /> : closed,
        }}
      />
    </HomeExperience>
  );
}
