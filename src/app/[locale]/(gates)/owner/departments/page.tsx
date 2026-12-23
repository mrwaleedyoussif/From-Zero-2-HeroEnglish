import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { CATALOG, defaultState, DIVISIONS } from "@/features/departments/catalog";
import { OpenForStudents } from "@/features/departments/components/open-for-students";
import { DepartmentSwitch } from "@/features/departments/components/department-switches";
import { departmentIcon } from "@/features/departments/icons";
import { departmentStates } from "@/features/departments/states";
import { requirePermission } from "@/lib/auth/guard";
import "@/features/departments/components/department-grid.css";

/** Owner: open, close or hide every department, for every learner at once. */
export default async function OwnerDepartmentsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/owner/departments">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePermission(locale, "visibility:manage", "page.owner.departments");
  const t = await getTranslations("OwnerDepartments");
  const td = await getTranslations("Departments");
  const chosen = await departmentStates();
  const { q } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("intro")} />
      <OpenForStudents query={typeof q === "string" ? q : undefined} />
      <p className="text-sm text-muted-foreground">{t("stateHelp")}</p>
      <div className="grid gap-6 xl:grid-cols-2">
        {DIVISIONS.map((division) => (
          <section
            key={division}
            data-division={division}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <h2 className="text-lg font-bold">{td(`division.${division}`)}</h2>
            <ul className="flex flex-col divide-y divide-border">
              {CATALOG.filter((d) => d.division === division).map((d) => {
                const Icon = departmentIcon(d.key);
                const state = chosen.get(d.key) ?? defaultState(d);
                return (
                  <li
                    key={d.key}
                    data-hue={d.hue}
                    className="flex flex-wrap items-center gap-3 py-2.5"
                  >
                    <span aria-hidden className="icon-tile size-9 rounded-lg">
                      <Icon className="size-5" />
                    </span>
                    <span className="min-w-32 flex-1 font-medium">{td(`names.${d.key}`)}</span>
                    <DepartmentSwitch
                      department={d.key}
                      name={td(`names.${d.key}`)}
                      initial={state}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
