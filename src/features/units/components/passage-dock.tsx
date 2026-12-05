"use client";

import { BookOpenText, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Rich } from "@/components/rich";
import "./units.css";

export interface DockText {
  /** Where the text sits on the page (a CSS selector). */
  anchor: string;
  title: string;
  paragraphs: string[];
}

/**
 * Keeps a reading text at hand while the learner answers: once the text has scrolled out of
 * view and its questions are on screen, the text stays fixed on the screen (beside the questions
 * on wide screens, under them on narrow ones); the learner may hide it and bring it back. With several texts (a quiz
 * with reading groups) it offers the last one scrolled past.
 */
export function PassageDock({
  texts,
  area,
  className = "",
  beside = true,
}: {
  texts: DockText[];
  /** The questions (CSS selector, may list several): the button shows only beside them. */
  area: string;
  /** E.g. "lg:hidden" where the page already keeps the text beside the questions. */
  className?: string;
  /** Wide screens make room for the fixed text beside the questions. */
  beside?: boolean;
}) {
  const t = useTranslations("Units");
  const [current, setCurrent] = useState<number>(-1);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const check = () => {
      const zones = [...document.querySelectorAll(area)];
      const inArea = zones.some((z) => {
        const r = z.getBoundingClientRect();
        return r.top < window.innerHeight * 0.8 && r.bottom > 80;
      });
      let past = -1;
      texts.forEach((x, i) => {
        const el = document.querySelector(x.anchor);
        if (el && el.getBoundingClientRect().bottom < 60) past = i;
      });
      setCurrent(inArea ? past : -1);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [texts, area]);

  const text = texts[current];
  const shown = !!text && open;
  useEffect(() => {
    // The questions move aside for the fixed text (see units.css).
    if (shown) document.documentElement.dataset.passageOpen = beside ? "side" : "under";
    else delete document.documentElement.dataset.passageOpen;
    return () => {
      delete document.documentElement.dataset.passageOpen;
    };
  }, [shown, beside]);
  if (!text) return null;
  return (
    <div className={className} data-passage-dock>
      {open ? (
        <aside
          aria-label={text.title}
          data-passage-fixed
          className="unit-dock fixed inset-x-3 bottom-24 z-30 flex max-h-[42dvh] flex-col rounded-2xl border-2 shadow-2xl md:inset-x-auto md:end-6 md:w-[28rem] xl:top-24 xl:max-h-none"
        >
          <header className="flex items-center justify-between gap-2 border-b px-4 py-2">
            <strong className="flex items-center gap-2">
              <BookOpenText aria-hidden className="size-5" />
              {text.title}
            </strong>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex size-10 items-center justify-center rounded-full hover:bg-muted"
            >
              <X aria-hidden className="size-5" />
              <span className="sr-only">{t("hideText")}</span>
            </button>
          </header>
          <div
            dir="ltr"
            className="flex flex-col gap-3 overflow-y-auto px-4 py-3 text-start text-base leading-relaxed md:text-lg"
          >
            {text.paragraphs.map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                <Rich text={p} />
              </p>
            ))}
          </div>
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="unit-dock-button fixed end-4 bottom-24 z-30 inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-bold shadow-xl"
        >
          <BookOpenText aria-hidden className="size-5" />
          {t("showText")}
        </button>
      )}
    </div>
  );
}
