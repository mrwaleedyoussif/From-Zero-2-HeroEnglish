import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { DepartmentGrid } from "@/features/departments/components/department-grid";
import { departmentsForStaff } from "@/features/departments/states";
import { requirePermission } from "@/lib/auth/guard";

/** Every department, to open its courses and recommend them, in the teacher's own menu. */
export default async function TeacherDepartmentsPage({
  params,
}: PageProps<"/[locale]/teacher/departments">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "content:view", "page.teacher.departments");
  const t = await getTranslations("Departments");
  const lang = (await getLocale()) === "ar" ? "ar" : "en";
  return (
    <>
      <PageHeader title={t("allForStaff")} description={t("staffHint")} />
      <DepartmentGrid
        audience="all"
        all={await departmentsForStaff(actor.effective.id)}
        locale={lang}
        linked
        heading="h2"
      />
    </>
  );
}
