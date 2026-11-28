import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { StudentContent } from "@/features/departments/components/student-content";
import { can } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";
import { createClient } from "@/lib/supabase/server";

/** A teacher chooses what one of their students is shown. */
export default async function LearnerContentPage({
  params,
}: PageProps<"/[locale]/teacher/groups/[student]/content">) {
  const { locale, student } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "students:edit", "page.teacher.groups");
  if (
    !z.guid().safeParse(student).success ||
    actor.viewAs ||
    !(await can(actor, "lessons:assign", { userId: student }))
  )
    notFound();
  const t = await getTranslations("StudentContent");
  const db = await createClient();
  const { data: person } = await db
    .from("profiles")
    .select("full_name, kind")
    .eq("id", student)
    .maybeSingle();
  if (person?.kind !== "student") notFound();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title={t("title", { name: person.full_name })} description={t("intro")} />
      <StudentContent studentId={student} />
    </div>
  );
}
