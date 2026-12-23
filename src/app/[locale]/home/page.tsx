import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { enterableGates } from "@/gates/access";
import { GateWidgets } from "@/gates/components/gate-widgets";
import { HomeCards } from "@/gates/components/home-cards";
import { requireActor } from "@/lib/auth/guard";
import { isVisible } from "@/lib/visibility/server";

/** Everyone's first page after signing in: what they are allowed to use, then their dashboard. */
export default async function HomePage({ params }: PageProps<"/[locale]/home">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireActor(locale);
  const gates = await enterableGates(actor);
  const [first] = gates;
  const t = await getTranslations("Landing");
  const title = t("welcome", { name: actor.effective.full_name });
  if (!first)
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground">{t("noGate")}</CardContent>
      </Card>
    );
  return (
    <>
      <PageHeader title={title} description={t("yours")} />
      <HomeCards gates={gates} actor={actor} />
      {(await isVisible(actor, `page.${first.key}.home`)) && (
        <GateWidgets gate={first} actor={actor} />
      )}
    </>
  );
}
