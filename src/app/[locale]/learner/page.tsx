import { redirect } from "@/i18n/navigation";

/** The old address for learners outside a school: the sign-up on the one sign-in page now. */
export default async function LearnerPage({ params }: PageProps<"/[locale]/learner">) {
  const { locale } = await params;
  redirect({ href: { pathname: "/", query: { join: "1" } }, locale });
}
