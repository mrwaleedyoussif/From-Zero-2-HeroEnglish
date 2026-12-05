import { setRequestLocale } from "next-intl/server";
import { RosterManager } from "@/features/roster/components/roster-manager";
import { requirePermission } from "@/lib/auth/guard";

/** Classes and students: remove a student from a class, or a whole class. */
export default async function RosterPage({
  params,
  searchParams,
}: PageProps<"/[locale]/teacher/roster">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "classes:remove", "page.teacher.roster");
  return (
    <RosterManager actor={actor} basePath="/teacher/roster" wanted={(await searchParams).class} />
  );
}
