"use client";

import { useLocale, useTranslations } from "next-intl";
import { type FormEvent, startTransition, useActionState, useState } from "react";
import { SecretInput } from "@/components/secret-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type FormState, sendMagicLink, signInWithGoogle } from "../actions";
import { signIn } from "../sign-in-action";

const initial: FormState = { status: "idle" };

/**
 * Everyone signs in here. A username goes with its password; an email address (the Owner and
 * Andalus staff) may also ask for a sign-in link instead of typing a password.
 */
export function SignInForm({ defaultSchool }: { defaultSchool?: string }) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [who, setWho] = useState("");
  const [secret, setSecret] = useState("");
  const [state, action, pending] = useActionState(signIn, initial);
  const [link, sendLink, sending] = useActionState(sendMagicLink, initial);
  // Which of the two was used last: only its message is shown.
  const [asked, setAsked] = useState<"password" | "link">("password");
  // Newer cards: username + password. Older ones also have a school code (and a PIN).
  const [withCode, setWithCode] = useState(!!defaultSchool);
  const byEmail = !withCode && who.includes("@");
  const shown = asked === "link" ? link : state;

  // Submitted in a transition, so a failed attempt keeps what was typed (except the password).
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const pressed = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("name");
    const byLink = byEmail && (pressed === "link" || !secret);
    setAsked(byLink ? "link" : "password");
    setSecret("");
    if (byLink) data.set("email", who.trim());
    startTransition(() => (byLink ? sendLink : action)(data));
  };

  if (asked === "link" && link.status === "sent")
    return (
      <Alert role="status">
        <AlertDescription>{t("sent")}</AlertDescription>
      </Alert>
    );

  return (
    <div className="flex flex-col gap-4">
      <form action={action} onSubmit={submit} className="flex flex-col gap-3" data-sign-in>
        <input type="hidden" name="locale" value={locale} />
        {withCode && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="schoolCode">{t("schoolCode")}</Label>
            <Input
              id="schoolCode"
              name="schoolCode"
              defaultValue={defaultSchool}
              dir="ltr"
              autoCapitalize="characters"
              autoComplete="organization"
              required
              className="uppercase"
            />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="who">{t(withCode ? "username" : "usernameOrEmail")}</Label>
          <Input
            id="who"
            name="who"
            value={who}
            onChange={(e) => setWho(e.target.value)}
            dir="ltr"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="username"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pin">{t(withCode ? "pin" : "password")}</Label>
          <SecretInput
            id="pin"
            name="pin"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            maxLength={72}
            dir="ltr"
            autoCapitalize="none"
            autoComplete="current-password"
            required={!byEmail}
          />
        </div>
        {shown.status === "error" && shown.message && (
          <p role="alert" className="text-sm text-destructive">
            {t(`errors.${shown.message}`)}
          </p>
        )}
        <Button type="submit" size="lg" disabled={pending || sending}>
          {t("signIn")}
        </Button>
        {byEmail && (
          <Button
            type="submit"
            name="link"
            size="lg"
            variant="outline"
            disabled={pending || sending}
          >
            {t("sendLink")}
          </Button>
        )}
      </form>
      <button
        type="button"
        data-code-toggle
        className="min-h-11 self-start text-start text-sm text-primary underline-offset-4 hover:underline"
        onClick={() => setWithCode((v) => !v)}
      >
        {t(withCode ? "noSchoolCode" : "haveSchoolCode")}
      </button>
      <form action={signInWithGoogle} className="flex flex-col gap-3 border-t pt-4">
        <input type="hidden" name="locale" value={locale} />
        <Button type="submit" variant="outline" className="w-full">
          {t("google")}
        </Button>
      </form>
    </div>
  );
}
