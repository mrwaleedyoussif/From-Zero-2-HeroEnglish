import { getTranslations } from "next-intl/server";
import { localDay } from "@/lib/time";

const field = "min-h-11 rounded-xl border border-input bg-background px-3 font-normal";

/** Recommend or assign, the day, and a note: the same for every kind of work. */
export async function GiveWhen({ lesson }: { lesson: boolean }) {
  const t = await getTranslations("GiveWork");
  const [name, recommend, assign] = lesson
    ? ["required", "optional", "required"]
    : ["mode", "recommend", "assign"];
  return (
    <>
      <fieldset className="flex flex-wrap gap-3">
        <legend className="mb-1 text-sm font-semibold">{t("how")}</legend>
        <label className="flex min-h-11 items-center gap-2 rounded-xl border px-3">
          <input type="radio" name={name} value={recommend} defaultChecked />
          {t("recommend")}
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-xl border px-3">
          <input type="radio" name={name} value={assign} data-assign />
          {t("assign")}
        </label>
      </fieldset>
      <p className="text-xs text-muted-foreground">{t("howHelp")}</p>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("due")}
        <input type="date" name={lesson ? "due_on" : "due"} min={localDay()} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {t("note")}
        <input name="note" maxLength={300} className={field} />
      </label>
    </>
  );
}
