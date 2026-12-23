import { getTranslations } from "next-intl/server";
import { FormRow, TextField } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SecretResultForm } from "@/features/users/components/secret-result-form";
import { addLearner } from "../place-actions";

/** Owner: a new learner, with no class yet. The username and password are shown once. */
export async function AddLearnerCard() {
  const t = await getTranslations("OwnerLearners");
  const tu = await getTranslations("Users");
  return (
    <Card data-add-learner>
      <CardHeader>
        <CardTitle>{t("addTitle")}</CardTitle>
        <CardDescription>{t("addHelp")}</CardDescription>
      </CardHeader>
      <CardContent>
        <SecretResultForm action={addLearner}>
          <FormRow>
            <TextField idPrefix="learner" label={tu("fullName")} name="full_name" required />
            <div className="flex min-h-9 items-center gap-2">
              <input id="learner-consent" name="consent" type="checkbox" className="size-4" />
              <Label htmlFor="learner-consent">{tu("consent")}</Label>
            </div>
            <Button type="submit">{t("addTitle")}</Button>
          </FormRow>
        </SecretResultForm>
      </CardContent>
    </Card>
  );
}
