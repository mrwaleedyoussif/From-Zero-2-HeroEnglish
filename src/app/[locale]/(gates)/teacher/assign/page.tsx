import { getTranslations, setRequestLocale } from "next-intl/server";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { LessonPicker } from "@/features/assign/components/lesson-picker";
import { StudentPicker } from "@/features/assign/components/student-picker";
import { assignMany } from "@/features/assign/actions";
import { pickClasses, pickLessons } from "@/features/assign/queries";
import { GiveWhen } from "@/features/units/components/give-when";
import { requirePermission } from "@/lib/auth/guard";

/** Give lessons: tick the students (of any class) and the lessons, then send once. */
export default async function AssignPage({
  params,
  searchParams,
}: PageProps<"/[locale]/teacher/assign">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "lessons:assign", "page.teacher.assign");
  const t = await getTranslations("AssignMany");
  const { unit, student } = await searchParams;
  const [classes, { lessons, courses }] = await Promise.all([
    pickClasses(actor),
    pickLessons(locale),
  ]);
  if (classes.length === 0 || actor.viewAs)
    return (
      <>
        <PageHeader title={t("title")} description={t("intro")} />
        <p className="text-muted-foreground" data-no-class>
          {t("noClass")}
        </p>
      </>
    );
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title={t("title")} description={t("intro")} />
      <ActionForm action={assignMany} className="flex flex-col gap-6" successMessage="recommended">
        <LessonPicker
          lessons={lessons}
          courses={courses}
          first={typeof unit === "string" ? unit : undefined}
        />
        <StudentPicker
          classes={classes}
          first={typeof student === "string" ? student : undefined}
        />
        <GiveWhen lesson={false} />
        <Button type="submit" size="lg" className="self-start" data-assign-send>
          {t("send")}
        </Button>
      </ActionForm>
    </div>
  );
}
