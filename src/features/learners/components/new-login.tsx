"use client";

import { useTranslations } from "next-intl";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** After sign-up: the username and password, shown once, then on to the next page. */
export function NewLogin({
  login,
  next,
}: {
  login: { username: string; password: string };
  next: string;
}) {
  const t = useTranslations("Learner");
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
      <Button asChild size="lg">
        <Link href={next}>{t("loginContinue")}</Link>
      </Button>
    </div>
  );
}
