import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { FormRow, TextField } from "@/components/field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { changeStaffEmail } from "../email-actions";
import { staffDomainFor, staffEmailFits } from "../school-email";

type School = { code: string; name_en: string } | null;

/** A member of staff's sign-in email, with the school's rule (Andalus: @as.edu.sa). */
export async function StaffEmailCard({
  userId,
  email,
  school,
}: {
  userId: string;
  email: string | null;
  school: School;
}) {
  const t = await getTranslations("SchoolEmail");
  const domain = staffDomainFor(school);
  const fits = staffEmailFits(school, email);
  return (
    <Card data-staff-email>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {t("title")}
          {!fits && (
            <Badge variant="destructive" data-needs-school-email>
              {t("needs", { domain: domain ?? "" })}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ActionForm action={changeStaffEmail} resetOnSuccess={false}>
          <input type="hidden" name="user_id" value={userId} />
          <FormRow>
            <TextField
              idPrefix="staff-email"
              label={t("email")}
              name="email"
              type="email"
              dir="ltr"
              defaultValue={email ?? ""}
              placeholder={domain ? `name@${domain}` : undefined}
              required
            />
            <Button type="submit">{t("save")}</Button>
          </FormRow>
        </ActionForm>
      </CardContent>
    </Card>
  );
}
