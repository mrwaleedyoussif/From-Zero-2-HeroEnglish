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
      title={t("up")}
      // On the edge, half-way up, opposite the menu button: there it never rests on a button
      // at the foot of a page.
      className="fixed start-0 top-1/2 z-30 flex h-12 w-8 -translate-y-1/2 items-center justify-center rounded-e-2xl border-2 border-s-0 border-white/70 bg-primary text-primary-foreground shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-12 print:hidden"
    >
      <ArrowUp aria-hidden className="size-6" />
      <span className="sr-only">{t("up")}</span>
    </button>
  );
}
