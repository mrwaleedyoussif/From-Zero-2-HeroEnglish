import { setRequestLocale } from "next-intl/server";
import { SignedInHeader } from "@/features/auth/components/signed-in-header";
import { Accommodations } from "@/features/learning/components/accommodations";
import { enterableGates } from "@/gates/access";
import { PersonShell } from "@/gates/components/person-shell";
import { requireEntry } from "@/gates/entry";
import { requireActor } from "@/lib/auth/guard";

/** The frame of the home page: the same header and menu as every other signed-in page. */
export default async function HomeLayout({ children, params }: LayoutProps<"/[locale]/home">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireActor(locale);
  const gates = await enterableGates(actor);
  const [first] = gates;
  if (!first)
    return (
      <div className="flex flex-1 flex-col">
        <SignedInHeader actor={actor} />
        <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-12">{children}</main>
      </div>
    );
  await requireEntry(locale, actor, first);
  return (
    <PersonShell actor={actor} gates={gates} look={first}>
      {first.theme === "student" ? <Accommodations>{children}</Accommodations> : children}
    </PersonShell>
  );
}
