import { GraduationCap, Languages, School } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { GROUPS, groupTop } from "@/features/age-groups/groups";
import { learnerGroup } from "@/features/age-groups/queries";
import { audienceFor, type Department, type Division } from "@/features/departments/catalog";
import { DepartmentGrid } from "@/features/departments/components/department-grid";
import { departmentsForLearner, departmentsForStaff } from "@/features/departments/states";
import { canSomewhere } from "@/lib/auth/can";
import { createClient } from "@/lib/supabase/server";
import type { WidgetProps } from ".";

const ICONS: Record<Division, ReactNode> = {
  exam: <GraduationCap aria-hidden className="size-5" />,
  general: <Languages aria-hidden className="size-5" />,
  school: <School aria-hidden className="size-5" />,
};

/** What this learner (or a teacher looking at learners' content) may see, and whose list it is. */
async function listFor({ actor }: WidgetProps): Promise<Department[] | null> {
  // Teachers and other staff who may see content: every department, each one open to them.
  if (await canSomewhere(actor, "content:view")) return departmentsForStaff(actor.effective.id);
  const schoolId = actor.effective.school_id;
  if (!schoolId) return null;
  const { data: school } = await (
    await createClient()
  )
    .from("schools")
    .select("code, name_en")
    .eq("id", schoolId)
    .maybeSingle();
  // A school without a list of its own: only what the Owner opened for this student.
  return departmentsForLearner((school && audienceFor(school)) || null, actor.effective.id);
}

/**
 * Student home: two divisions, Exam Preparation and General English (the learner's group, with
 * its levels), then the school's own departments where it has some.
 */
export async function StudentDepartmentsWidget(props: WidgetProps) {
  const { actor } = props;
  const t = await getTranslations("Departments");
  const locale = (await getLocale()) === "ar" ? "ar" : "en";
  const list = await listFor(props);
  if (!list?.length) return null;
  const staff = await canSomewhere(actor, "content:view");
  const { group } = await learnerGroup(actor.effective.id);
  const note: Record<Division, string> = {
    exam: t("division.examHint"),
    general: staff
      ? t("division.generalHint")
      : t("division.group", { group: t(`group.${group}`), top: groupTop(group) }),
    school: t("division.schoolHint"),
  };
  return (
    <div
      data-widget="widget.student.departments"
      className="flex min-w-0 flex-col gap-6 md:col-span-2 xl:col-span-3"
    >
      {(["exam", "general", "school"] as const).map((division) => {
        const items = list.filter((d) => d.division === division);
        if (!items.length) return null;
        return (
          <section
            key={division}
            className="flex flex-col gap-3"
            data-division-section={division}
            data-group={division === "general" && !staff ? group : undefined}
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="inline-flex items-center gap-2 text-lg font-bold">
                {ICONS[division]}
                {t(`division.${division}`)}
              </h2>
              <p className="text-sm text-muted-foreground">{note[division]}</p>
            </div>
            {division === "general" && staff ? (
              GROUPS.map((g) => (
                <details
                  key={g}
                  open={g === "Y"}
                  data-stage={g}
                  className="rounded-2xl border border-border bg-card p-4 open:pb-5"
                >
                  <summary className="min-h-11 cursor-pointer content-center font-bold">
                    {t(`group.${g}`)}{" "}
                    <span className="text-sm font-medium text-muted-foreground">
                      {t("division.levels", { top: groupTop(g) })}
                    </span>
                  </summary>
                  <div className="pt-3">
                    <DepartmentGrid audience="all" all={items} locale={locale} linked stage={g} />
                  </div>
                </details>
              ))
            ) : (
              <DepartmentGrid audience="all" all={items} locale={locale} linked />
            )}
          </section>
        );
      })}
    </div>
  );
}
