import { redirect } from "@/i18n/navigation";

/** Learners once had a list per school: the old addresses lead to the one list. */
export default async function OldDepartmentsPage({
  params,
}: PageProps<"/[locale]/departments/[audience]">) {
  const { locale } = await params;
  redirect({ href: "/departments", locale });
}
