import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { redirect } from "@/i18n/navigation";
import { requireActor } from "@/lib/auth/guard";
import { requireVisible } from "@/lib/visibility/server";
import { enterableGates } from "../access";
import type { GateConfig } from "../types";
import { GateWidgets } from "./gate-widgets";

/** A gate's dashboard. A person's first gate has none of its own: that is their home page. */
export async function GateHome({
  gate,
  params,
}: {
  gate: GateConfig;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireActor(locale);
  const [first] = await enterableGates(actor);
  if (first?.key === gate.key) redirect({ href: "/home", locale });
  await requireVisible(actor, `page.${gate.key}.home`);
  const t = await getTranslations("Registry");
  const tg = await getTranslations("Gates");
  return (
    <>
      <PageHeader
        title={t(`gate.${gate.key}`)}
        description={tg("welcome", { name: actor.effective.full_name })}
      />
      <GateWidgets gate={gate} actor={actor} />
    </>
  );
}
