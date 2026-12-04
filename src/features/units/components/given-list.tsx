import { getTranslations } from "next-intl/server";
import { formatDate } from "@/lib/i18n-names";
import { localDay } from "@/lib/time";
import { givenWork } from "../given-work";

/** What the student was already given, with Required / Recommended, the day and whether done. */
export async function GivenList({ studentId, locale }: { studentId: string; locale: string }) {
  const t = await getTranslations("GiveWork");
  const rows = await givenWork(studentId, locale);
  const today = localDay();
  return (
    <section className="flex flex-col gap-2" data-given={rows.length}>
      <h3 className="text-sm font-semibold">{t("given")}</h3>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">{t("nothingGiven")}</p>}
      <ul className="flex flex-col gap-2">
        {rows.slice(0, 30).map((r, i) => {
          const late = !r.done && r.due && r.due < today;
          return (
            <li
              key={`${r.kind}-${r.title}-${i}`}
              data-given-row={r.kind}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"
            >
              <span className="text-xs text-muted-foreground">{t(`kinds.${r.kind}`)}</span>
              <span className="min-w-0 flex-1 font-semibold">{r.title}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.required ? "bg-amber-500/20 text-amber-800 dark:text-amber-200" : "bg-muted"}`}
              >
                {t(r.required ? "required" : "suggested")}
              </span>
              {r.due && (
                <span className={late ? "font-semibold text-destructive" : "text-muted-foreground"}>
                  {t("dueOn", { date: formatDate(r.due, locale) })}
                </span>
              )}
              {r.kind !== "skill" && <span aria-hidden>{r.done ? "✅" : late ? "⏰" : "⏳"}</span>}
              {r.kind !== "skill" && (
                <span className="sr-only">{t(r.done ? "done" : "notDone")}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
