"use client";

import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { parentOf } from "@/lib/parent-path";

/** "Up" as in a file window: one level above where you are (lesson → unit → level → department). */
export function UpButton() {
  const t = useTranslations("Shell");
  const router = useRouter();
  const up = parentOf(usePathname());
  if (!up) return null;
  return (
    <button
      type="button"
      data-up={up}
      onClick={() => {
        // A lesson says where it sits: the nearest step of that line is the level above.
        const steps = document.querySelectorAll<HTMLAnchorElement>("[data-unit-trail] a");
        const near = steps[steps.length - 1];
        if (near) near.click();
        else router.push(up);
      }}
      className="fixed start-4 bottom-24 z-30 inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-white/70 bg-primary px-4 font-bold text-primary-foreground shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
    >
      <ArrowUp aria-hidden className="size-5" />
      {t("up")}
    </button>
  );
}
