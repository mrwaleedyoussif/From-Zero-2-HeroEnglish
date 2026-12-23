import { redirect } from "@/i18n/navigation";

/** The old student sign-in address (printed login cards): the one sign-in page now. */
export default async function StudentLoginPage({
  params,
  searchParams,
}: PageProps<"/[locale]/student-login">) {
  const { locale } = await params;
  const { school } = await searchParams;
  const query = { ...(typeof school === "string" && { school }) };
  redirect({ href: { pathname: "/", query }, locale });
}
