import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { StudentContent } from "@/features/departments/components/student-content";
import { StudentDepartments } from "@/features/departments/components/student-departments";
import { can } from "@/lib/auth/can";
import { requirePermission } from "@/lib/auth/guard";
import { platformTarget } from "@/lib/auth/scope";
import { createClient } from "@/lib/supabase/server";

/** The Owner chooses what one student is shown. */
export default async function UserContentPage({
  params,
}: PageProps<"/[locale]/owner/users/[id]/content">) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "users:view", "page.owner.users");
  if (
    !z.guid().safeParse(id).success ||
    actor.viewAs ||
    !(await can(actor, "lessons:assign", { userId: id }))
  )
    notFound();
  const t = await getTranslations("StudentContent");
  const db = await createClient();
  const { data: person } = await db
    .from("profiles")
    .select("full_name, kind")
    .eq("id", id)
    .maybeSingle();
  if (person?.kind !== "student") notFound();
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title={t("title", { name: person.full_name })} description={t("intro")} />
      {(await can(actor, "visibility:manage", platformTarget)) && (
        <StudentDepartments studentId={id} />
      )}
      <StudentContent studentId={id} />
    </div>
  );
}
