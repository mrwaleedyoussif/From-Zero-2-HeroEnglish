import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { LEVELS } from "@/features/units/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { audienceFor, departmentHref } from "../catalog";
import { saveStudentContent } from "../content-actions";
import { MOCKS } from "../content-limit";
import { allDepartments, contentLimit, departmentsFor } from "../states";

const box =
  "flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5";

/**
 * Owner or teacher: choose what one student is shown. Everything (the usual case), or only
 * the ticked departments, levels and units. The page that renders this has already checked
 * that the person may set lessons for the student, so the server reads the lists for them.
 */
export async function StudentContent({ studentId }: { studentId: string }) {
  const t = await getTranslations("StudentContent");
  const td = await getTranslations("Departments");
  const tu = await getTranslations("Units");
  const admin = createAdminClient();
  const [{ data: person }, { data: units }, limit] = await Promise.all([
    admin.from("profiles").select("schools(code, name_en)").eq("id", studentId).maybeSingle(),
    admin
      .from("course_units")
      .select("id, strand, level, unit, title")
      .eq("status", "active")
      .order("unit")
      .limit(2000),
    contentLimit(studentId),
  ]);
  // The student's own list of open departments; a school without a list: every one with content.
  const audience = person?.schools && audienceFor(person.schools);
  const departments = (
    audience ? (await departmentsFor(audience)).filter((d) => !d.soon) : allDepartments()
  ).filter((d) => departmentHref(d));

  return (
    <ActionForm action={saveStudentContent} resetOnSuccess={false} className="flex flex-col gap-4">
      <input type="hidden" name="student" value={studentId} />
      <fieldset className="flex flex-col gap-2" data-content-mode={limit ? "only" : "all"}>
        <legend className="mb-1 font-semibold">{t("mode")}</legend>
        <label className={box}>
          <input type="radio" name="mode" value="all" defaultChecked={!limit} />
          {t("all")}
        </label>
        <label className={box}>
          <input type="radio" name="mode" value="only" defaultChecked={!!limit} />
          {t("only")}
        </label>
      </fieldset>
      <p className="text-sm text-muted-foreground">{t("help")}</p>
      {departments.map((d) => {
        const strands = d.strands ?? (d.strand ? [d.strand] : []);
        const mine = (units ?? []).filter((u) => strands.includes(u.strand));
        const levels = LEVELS.filter((l) => mine.some((u) => u.level === l));
        return (
          <fieldset
            key={d.key}
            data-content-department={d.key}
            className="flex flex-col gap-2 rounded-xl border border-border p-3"
          >
            <label className="flex min-h-10 items-center gap-2 font-semibold">
              <input
                type="checkbox"
                name="department"
                value={d.key}
                defaultChecked={limit?.whole.has(d.key)}
              />
              {td(`names.${d.key}`)} <span className="font-normal">· {t("whole")}</span>
            </label>
            {d.key === "step" && (
              <label className={box} data-content-mocks>
                <input
                  type="checkbox"
                  name="department"
                  value={MOCKS}
                  defaultChecked={limit?.whole.has(MOCKS)}
                />
                {t("mocks")}
              </label>
            )}
            {levels.length > 0 && (
              <details open={!!limit && (limit.levels.has(d.key) || limit.units.has(d.key))}>
                <summary className="cursor-pointer text-sm font-semibold">{t("part")}</summary>
                <div className="mt-2 flex flex-col gap-2">
                  {levels.map((l) => (
                    <div key={l} className="flex flex-col gap-1" data-content-level={l}>
                      <label className={box}>
                        <input
                          type="checkbox"
                          name="level"
                          value={`${d.key}|${l}`}
                          defaultChecked={limit?.levels.get(d.key)?.has(l)}
                        />
                        {tu("level", { level: l })} · {t("wholeLevel")}
                      </label>
                      <details
                        open={mine.some((u) => u.level === l && limit?.units.get(d.key)?.has(u.id))}
                      >
                        <summary className="cursor-pointer ps-3 text-sm">
                          {t("units", { level: l })}
                        </summary>
                        <div className="mt-1 grid gap-1 ps-3 sm:grid-cols-2 lg:grid-cols-3">
                          {mine
                            .filter((u) => u.level === l)
                            .map((u) => (
                              <label key={u.id} className={`${box} text-sm`}>
                                <input
                                  type="checkbox"
                                  name="unit"
                                  value={`${d.key}|${u.id}`}
                                  defaultChecked={limit?.units.get(d.key)?.has(u.id)}
                                />
                                <span dir="ltr">
                                  {u.unit}. {u.title}
                                </span>
                              </label>
                            ))}
                        </div>
                      </details>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </fieldset>
        );
      })}
      <Button type="submit" className="self-start" data-content-save>
        {t("save")}
      </Button>
    </ActionForm>
  );
}
