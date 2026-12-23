import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { departmentHref, DEPARTMENT_STATES } from "../catalog";
import { departmentIcon } from "../icons";
import { saveUserDepartments } from "../open-actions";
import { allDepartments, userStates } from "../states";

const field = "min-h-11 rounded-xl border border-input bg-background px-3 text-sm";

/**
 * Owner, on any person's page: every department, each one as the list says
 * (the usual case) or open, closed ("Soon") or hidden for this person alone. The page that
 * renders this has already checked the Owner's right.
 */
export async function UserDepartments({ userId }: { userId: string }) {
  const t = await getTranslations("UserDepartments");
  const td = await getTranslations("Departments");
  const mine = await userStates(userId);
  const departments = allDepartments();
  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
      data-user-departments={mine.size}
    >
      <h2 className="text-lg font-bold">{t("title")}</h2>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      <ActionForm
        action={saveUserDepartments}
        resetOnSuccess={false}
        className="flex flex-col gap-3"
      >
        <input type="hidden" name="user" value={userId} />
        <ul className="grid gap-2 sm:grid-cols-2">
          {departments.map((d) => {
            const Icon = departmentIcon(d.key);
            const state = mine.get(d.key);
            return (
              <li
                key={d.key}
                data-hue={d.hue}
                data-user-department={d.key}
                data-state={state ?? "list"}
                className="flex flex-wrap items-center gap-2.5 rounded-xl border border-border bg-background p-2"
              >
                <span aria-hidden className="icon-tile size-8 rounded-lg [&_svg]:size-4">
                  <Icon />
                </span>
                <span className="min-w-0 flex-1 font-semibold" id={`dept-${d.key}`}>
                  {td(`names.${d.key}`)}
                </span>
                <select
                  name={`state:${d.key}`}
                  defaultValue={state ?? ""}
                  aria-labelledby={`dept-${d.key}`}
                  className={field}
                >
                  <option value="">{t("asList")}</option>
                  {/* A department with no lessons yet can be announced or hidden, not opened. */}
                  {DEPARTMENT_STATES.filter((s) => s !== "open" || departmentHref(d)).map((s) => (
                    <option key={s} value={s}>
                      {t(`states.${s}`)}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
        <Button type="submit" className="self-start" data-user-departments-save>
          {t("save")}
        </Button>
      </ActionForm>
    </section>
  );
}
