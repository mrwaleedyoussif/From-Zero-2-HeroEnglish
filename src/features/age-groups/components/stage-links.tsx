import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { type Group, GROUPS, groupTop } from "../groups";

/** Staff, on a department's lessons: all levels, or those of one stage only. */
export async function StageLinks({ here, stage }: { here: string; stage?: Group }) {
  const t = await getTranslations("Departments");
  const link = (key: Group | undefined, label: string, levels: string) => (
    <li key={key ?? "all"}>
      <Link
        href={key ? `${here}?stage=${key}` : here}
        aria-current={stage === key ? "page" : undefined}
        data-stage-link={key ?? "all"}
        className="flex min-h-11 flex-col justify-center rounded-2xl border border-border bg-card px-4 py-2 text-sm font-bold hover:bg-muted aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
      >
        {label}
        <span dir="ltr" className="text-xs font-medium rtl:text-right">
          {levels}
        </span>
      </Link>
    </li>
  );
  return (
    <nav aria-label={t("stages")}>
      <ul className="flex flex-wrap gap-2">
        {link(undefined, t("allStages"), "Pre-A1 – C2")}
        {GROUPS.map((g) => link(g, t(`group.${g}`), `Pre-A1 – ${groupTop(g)}`))}
      </ul>
    </nav>
  );
}
