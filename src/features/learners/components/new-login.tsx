"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type FormState, studentSignIn } from "@/features/auth/actions";
import { Link } from "@/i18n/navigation";

const idle: FormState = { status: "idle" };

/**
 * After sign-up: the username and password, shown once. "Continue" signs in with them (the
 * sign-up's email session ends there); someone still waiting for approval goes to that page.
 */
export function NewLogin({
  login,
  next,
}: {
  login: { username: string; password: string };
  next: string;
}) {
  const t = useTranslations("Learner");
  const tAuth = useTranslations("Auth");
  const locale = useLocale();
  const [state, action, pending] = useActionState(studentSignIn, idle);
  return (
    <div className="flex flex-col gap-4" data-new-login>
      <Alert role="status">
        <AlertTitle>{t("loginTitle")}</AlertTitle>
        <AlertDescription className="flex flex-col gap-2">
          <span>{t("loginHelp")}</span>
          <dl dir="ltr" className="grid grid-cols-[auto_1fr] gap-x-3 font-mono text-lg">
            <dt className="text-muted-foreground">{t("loginUsername")}</dt>
            <dd className="font-bold" data-login-username>
              {login.username}
            </dd>
            <dt className="text-muted-foreground">{t("loginPassword")}</dt>
            <dd className="font-bold tracking-wider" data-login-password>
              {login.password}
            </dd>
          </dl>
        </AlertDescription>
      </Alert>
      {next === "/learner/pending" ? (
        <Button asChild size="lg">
          <Link href={next}>{t("loginContinue")}</Link>
        </Button>
      ) : (
        <form action={action}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="username" value={login.username} />
          <input type="hidden" name="pin" value={login.password} />
          <input type="hidden" name="next" value={next} />
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {t("loginContinue")}
          </Button>
        </form>
      )}
      {state.status === "error" && state.message && (
        <p role="alert" className="text-sm text-destructive">
          {tAuth(`errors.${state.message}`)}
        </p>
      )}
    </div>
  );
}
