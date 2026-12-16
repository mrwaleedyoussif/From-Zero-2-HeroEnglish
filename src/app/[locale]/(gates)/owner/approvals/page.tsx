import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { type ApprovalRow, approvalLists } from "@/features/free-placement/approvals";
import { ApprovalItem } from "@/features/free-placement/components/approval-item";
import { can } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";
import { platformTarget } from "@/lib/auth/scope";
import { formatDateTime } from "@/lib/i18n-names";

export const dynamic = "force-dynamic";

/** New learners wait after their placement test until the Owner opens their lessons. */
export default async function ApprovalsPage({ params }: PageProps<"/[locale]/owner/approvals">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "visibility:manage", "page.owner.approvals");
  const t = await getTranslations("Approvals");
  const { waiting, recent } = await approvalLists();
  const canDecide = !actor.viewAs && (await can(actor, "visibility:manage", platformTarget));
  const list = (rows: ApprovalRow[], approved: boolean) => (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <ApprovalItem
          key={row.id}
          row={row}
          approved={approved}
          canDecide={canDecide}
          when={
            row.at
              ? t(approved ? "approvedAt" : "testedAt", { date: formatDateTime(row.at, locale) })
              : t("notYet")
          }
        />
      ))}
    </ul>
  );
  return (
    <>
      <PageHeader title={t("title")} description={t("intro")} />
      <Card>
        <CardHeader>
          <CardTitle>{t("waiting", { count: waiting.length })}</CardTitle>
        </CardHeader>
        <CardContent>
          {waiting.length ? list(waiting, false) : <p className="text-sm">{t("empty")}</p>}
        </CardContent>
      </Card>
      {recent.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("recent")}</CardTitle>
          </CardHeader>
          <CardContent>{list(recent, true)}</CardContent>
        </Card>
      )}
    </>
  );
}
