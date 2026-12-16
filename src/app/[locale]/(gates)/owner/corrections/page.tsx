import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CorrectionItem } from "@/features/free-placement/components/correction-list";
import { PriceForm } from "@/features/free-placement/components/price-form";
import { type CorrectionRequest, correctionRequests } from "@/features/free-placement/corrections";
import { tasksReady, writingPrice } from "@/features/free-placement/task-queries";
import { aiReady } from "@/lib/ai";
import { can } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";
import { platformTarget } from "@/lib/auth/scope";
import { formatDateTime } from "@/lib/i18n-names";

export const dynamic = "force-dynamic";
// Approving marks the writing with the AI reader at once.
export const maxDuration = 60;

/** Paid writing corrections after the free placement test: the Owner approves once paid. */
export default async function CorrectionsPage({
  params,
}: PageProps<"/[locale]/owner/corrections">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "billing:manage", "page.owner.corrections");
  const t = await getTranslations("Corrections");
  const ready = await tasksReady();
  const [{ waiting, recent }, price] = ready
    ? await Promise.all([correctionRequests(), writingPrice()])
    : [{ waiting: [], recent: [] }, 5];
  const canDecide = !actor.viewAs && (await can(actor, "billing:manage", platformTarget));
  const list = (items: CorrectionRequest[]) => (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <CorrectionItem
          key={item.id}
          item={item}
          canDecide={canDecide}
          asked={t("asked", {
            date: item.requestedAt ? formatDateTime(item.requestedAt, locale) : "—",
          })}
        />
      ))}
    </ul>
  );
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      {!aiReady() && (
        <Alert>
          <AlertDescription>{t("aiOff")}</AlertDescription>
        </Alert>
      )}
      {ready && canDecide && <PriceForm price={price} />}
      <Card>
        <CardHeader>
          <CardTitle>{t("waiting", { count: waiting.length })}</CardTitle>
        </CardHeader>
        <CardContent>
          {waiting.length ? list(waiting) : <p className="text-sm">{t("empty")}</p>}
        </CardContent>
      </Card>
      {recent.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("recent")}</CardTitle>
          </CardHeader>
          <CardContent>{list(recent)}</CardContent>
        </Card>
      )}
    </>
  );
}
