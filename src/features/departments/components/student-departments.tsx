import { getTranslations } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { audienceFor, departmentHref } from "../catalog";
import { departmentIcon } from "../icons";
import { saveStudentDepartments } from "../open-actions";
import { allDepartments, departmentsFor, openedFor } from "../states";

/**
 * Owner: open a department for this one student. Listed are the departments with lessons that
 * the student's own list does not open (it says "Soon", hides them, or does not have them).
 * The page that renders this has already checked the Owner's right.
 */
export async function StudentDepartments({ studentId }: { studentId: string }) {
  const t = await getTranslations("StudentContent");
  const td = await getTranslations("Departments");
  const [{ data: person }, opened] = await Promise.all([
    createAdminClient()
      .from("profiles")
      .select("schools(code, name_en)")
      .eq("id", studentId)
      .maybeSingle(),
    openedFor(studentId),
  ]);
  const audience = person?.schools && audienceFor(person.schools);
  const open = new Set(
    (audience ? await departmentsFor(audience) : []).filter((d) => !d.soon).map((d) => d.key),
  );
  const closed = allDepartments().filter((d) => departmentHref(d) && !open.has(d.key));

  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-border p-4"
      data-open-departments={opened.size}
    >
      <h2 className="text-lg font-bold">{t("openTitle")}</h2>
      {closed.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("openNone")}</p>
      ) : (
        <ActionForm
          action={saveStudentDepartments}
          resetOnSuccess={false}
          className="flex flex-col gap-3"
        >
          <input type="hidden" name="student" value={studentId} />
          <p className="text-sm text-muted-foreground">{t("openHelp")}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {closed.map((d) => {
              const Icon = departmentIcon(d.key);
              return (
                <label
                  key={d.key}
                  data-hue={d.hue}
                  className="flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2 font-semibold"
                >
                  <input
                    type="checkbox"
                    name="department"
                    value={d.key}
                    defaultChecked={opened.has(d.key)}
                    className="size-5"
                  />
                  <span aria-hidden className="icon-tile size-8 rounded-lg [&_svg]:size-4">
                    <Icon />
                  </span>
                  {td(`names.${d.key}`)}
                </label>
              );
            })}
          </div>
          <Button type="submit" className="self-start" data-open-save>
            {t("openSave")}
          </Button>
        </ActionForm>
      )}
    </section>
  );
}
