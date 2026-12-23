import { getTranslations } from "next-intl/server";
import { NO_CLASS, TEACHER } from "../place";
import type { PlaceOptions } from "../list-queries";

/** A menu of the classes the Owner built, by school; to move learners, also "one teacher". */
export async function PlaceSelect({
  name,
  label,
  first,
  options,
  locale,
  value,
  teachers = false,
}: {
  name: string;
  label: string;
  /** The empty choice: "Everyone" in the filter, "Choose" when moving. */
  first: string;
  options: PlaceOptions;
  locale: string;
  value?: string;
  teachers?: boolean;
}) {
  const t = await getTranslations("OwnerLearners");
  return (
    <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="min-h-11 max-w-full rounded-md border border-input bg-background px-3"
      >
        <option value="">{first}</option>
        <option value={NO_CLASS}>{t(teachers ? "takeOut" : "noClass")}</option>
        {options.schools
          .filter((s) => s.classes.length > 0)
          .map((s) => (
            <optgroup key={s.id} label={locale === "ar" ? s.name_ar : s.name_en}>
              {s.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </optgroup>
          ))}
        {teachers && options.staff.length > 0 && (
          <optgroup label={t("oneTeacher")}>
            {options.staff.map((p) => (
              <option key={p.id} value={`${TEACHER}${p.id}`}>
                {p.full_name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  );
}
