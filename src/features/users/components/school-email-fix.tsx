import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { EmailBlocked } from "../school-email-queries";
import { switchLogin } from "../switch-actions";
import { SecretResultForm } from "./secret-result-form";

/**
 * Owner → Users: people whose email no longer signs them in. Andalus staff get their school
 * address (on their page); everyone else gets a username + password, shown once here.
 */
export async function SchoolEmailFixCard({ people }: { people: EmailBlocked[] }) {
  if (!people.length) return null;
  const t = await getTranslations("SchoolEmail");
  return (
    <Card data-school-email-fix className="border-amber-400/60">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {t("fixTitle")}
          <Badge variant="secondary">{people.length}</Badge>
        </CardTitle>
        <CardDescription>{t("fixIntro")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3 text-sm">
          {people.map((p) => (
            <li key={p.id} data-blocked={p.id} className="flex flex-col gap-1 border-b pb-3">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link
                  href={`/owner/users/${p.id}`}
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {p.fullName}
                </Link>
                <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                  {p.schoolCode} · {p.email}
                </span>
              </div>
              {p.andalus ? (
                <p className="text-muted-foreground">{t("andalusFix")}</p>
              ) : (
                <SecretResultForm action={switchLogin}>
                  <input type="hidden" name="user_id" value={p.id} />
                  <Button type="submit" size="sm" variant="outline">
                    {t("makeLogin")}
                  </Button>
                </SecretResultForm>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
