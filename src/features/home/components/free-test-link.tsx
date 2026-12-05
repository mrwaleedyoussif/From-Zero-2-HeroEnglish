import { Compass } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { HomeTexts } from "../copy";

/** The free placement test: open to everyone, before any sign-in. */
export function FreeTestLink({ texts }: { texts: HomeTexts }) {
  const other = texts.other.lang;
  return (
    <Link
      href="/placement"
      data-free-link
      className="z2h-rise inline-flex min-h-12 items-center gap-2 self-center rounded-full bg-[#fcd34d] px-6 font-bold text-[#0e223d] outline-none hover:bg-[#fde68a] focus-visible:ring-4 focus-visible:ring-white"
    >
      <Compass aria-hidden className="size-5" />
      {texts.main.copy.freeTest}
      <span
        lang={other}
        dir={other === "ar" ? "rtl" : "ltr"}
        className="inline-block font-semibold opacity-80"
      >
        {texts.other.copy.freeTest}
      </span>
    </Link>
  );
}
