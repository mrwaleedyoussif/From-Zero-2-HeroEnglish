import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { StaffToMove } from "../school-email-queries";

/** Owner → Users: Andalus staff still signing in without @as.edu.sa (they keep working). */
export async function SchoolEmailFixCard({ people }: { people: StaffToMove[] }) {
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
        <ul className="flex flex-col gap-1 text-sm">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline gap-x-2">
              <Link
                href={`/owner/users/${p.id}`}
                className="text-primary underline-offset-4 hover:underline"
              >
                {p.fullName}
              </Link>
              <span dir="ltr" className="font-mono text-xs text-muted-foreground">
                {p.schoolCode} · {p.email ?? "—"}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
