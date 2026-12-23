import { redirect } from "@/i18n/navigation";

/** The old staff sign-in address (saved links, emails already sent): the one sign-in page now. */
export default async function LoginPage({ params, searchParams }: PageProps<"/[locale]/login">) {
  const { locale } = await params;
  const { error, link } = await searchParams;
  const query = {
    ...(typeof error === "string" && { error }),
    ...(typeof link === "string" && { link }),
  };
  redirect({ href: { pathname: "/", query }, locale });
}
