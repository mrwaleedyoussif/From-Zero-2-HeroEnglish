"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SecretInput } from "@/components/secret-input";
import { Label } from "@/components/ui/label";
import type { FormState } from "../actions";
import { setPassword } from "../password-actions";

const initial: FormState = { status: "idle" };

/** Choose or change the password used on the sign-in page. */
export function SetPasswordForm() {
  const t = useTranslations("Auth");
  const [state, action, pending] = useActionState(setPassword, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.status === "sent" && (
        <Alert role="status">
          <AlertDescription>{t("passwordSaved")}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="new-password">{t("newPassword")}</Label>
        <SecretInput
          id="new-password"
          name="password"
          autoComplete="new-password"
          dir="ltr"
          minLength={10}
          maxLength={72}
          required
        />
        <p className="text-sm text-[var(--z-soft)]">{t("passwordRule")}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-password">{t("confirmPassword")}</Label>
        <SecretInput
          id="confirm-password"
          name="confirm"
          autoComplete="new-password"
          dir="ltr"
          required
        />
      </div>
      {state.status === "error" && state.message && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${state.message}`)}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {t("savePassword")}
      </Button>
    </form>
  );
}
