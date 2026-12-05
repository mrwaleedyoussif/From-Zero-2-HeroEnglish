"use client";

import { ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** A round "Up" button that appears once the page is scrolled down and goes back to the top. */
export function ScrollTop() {
  const t = useTranslations("Shell");
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => setShow(window.scrollY > 500);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      data-scroll-top
      onClick={() => {
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      }}
      className="fixed start-4 bottom-24 z-30 inline-flex min-h-12 items-center gap-1.5 rounded-full border-2 border-white/70 bg-primary px-4 font-bold text-primary-foreground shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
    >
      <ArrowUp aria-hidden className="size-5" />
      {t("up")}
    </button>
  );
}
