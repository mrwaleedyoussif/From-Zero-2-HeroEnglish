"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

/**
 * In a unit whose parts are its lessons (the page carries data-unit-parts), the end of each part
 * leads on to the next one.
 */
export function NextPart() {
  const t = useTranslations("Units");
  const here = useRef<HTMLSpanElement>(null);
  const [next, setNext] = useState<string>();
  useEffect(() => {
    if (!document.querySelector("[data-unit-parts]")) return;
    const parts = [...document.querySelectorAll<HTMLElement>("section[id^='part-']")];
    const at = parts.findIndex((p) => p.contains(here.current));
    setNext(parts[at + 1]?.id);
  }, []);
  return (
    <span ref={here} className="flex justify-end empty:hidden">
      {next && (
        <a
          href={`#${next}`}
          data-next-part={next}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 font-bold text-primary-foreground shadow-md"
        >
          {t("nextLesson")}
          <ChevronDown aria-hidden className="size-5" />
        </a>
      )}
    </span>
  );
}
