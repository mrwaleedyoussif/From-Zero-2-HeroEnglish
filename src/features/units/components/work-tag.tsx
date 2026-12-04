import { getLocale, getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/i18n-names";

/** "Required · by 12 Dec" on work a teacher assigned; just the date on a recommendation. */
export async function WorkTag({ required, due }: { required: boolean; due: string | null }) {
  if (!required && !due) return null;
  const t = await getTranslations("GiveWork");
  const locale = await getLocale();
  return (
    <span
      className="flex flex-wrap gap-2 text-xs font-semibold"
      data-work-tag={required ? "required" : "due"}
    >
      {required && (
        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-800 dark:text-amber-200">
          {t("required")}
        </span>
      )}
      {due && (
        <span className="text-muted-foreground">
          {t("dueOn", { date: formatDate(due, locale) })}
        </span>
      )}
    </span>
  );
}
