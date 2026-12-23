import { getTranslations } from "next-intl/server";
import { PrintButton } from "@/features/insights/components/print-button";
import { isStarter } from "@/features/learning/starter";
import type { Actor } from "@/lib/auth/session";
import { visibleOnly } from "@/lib/visibility/server";
import type { GateConfig } from "../types";
import { WidgetSlot } from "./widget-slot";

/** A gate's dashboard: the config's widgets this person may see (SPEC §11). */
export async function GateWidgets({ gate, actor }: { gate: GateConfig; actor: Actor }) {
  const hide = gate.starterHides?.length && (await isStarter(actor)) ? gate.starterHides : [];
  const widgets = (await visibleOnly(actor, gate.homeWidgets, (k) => k)).filter(
    (k) => !hide.includes(k),
  );
  if (widgets.length === 0) {
    const t = await getTranslations("Gates");
    return <p className="text-muted-foreground">{t("noWidgets")}</p>;
  }
  return (
    <>
      {gate.theme === "staff" && (
        <div className="-my-3 flex justify-end print:hidden">
          <PrintButton label={(await getTranslations("Insights"))("pdf")} />
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {widgets.map((key) => (
          <WidgetSlot key={key} widgetKey={key} actor={actor} />
        ))}
      </div>
    </>
  );
}
