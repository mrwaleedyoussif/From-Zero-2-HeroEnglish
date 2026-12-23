import Image from "next/image";
import type { ReactNode } from "react";
import { InstallApp } from "@/components/install-app";
import type { HomeTexts } from "../copy";
import { SchoolStrip } from "./school-strip";
import "../home.css";
import "../home-cards.css";

/** Letters and marks that drift up behind the page: [glyph, left %, delay s, colour]. */
const FLOATERS = [
  ["A", 6, 0, "violet"],
  ["B", 18, 5, "gold"],
  ["C", 31, 9, "sky"],
  ["✦", 44, 2, "rose"],
  ["Hi", 58, 7, "mint"],
  ["?", 70, 11, "gold"],
  ["Z", 82, 4, "sky"],
  ["★", 93, 8, "violet"],
] as const;

/** The home page: the logo, the schools, then signing in or signing up (children). */
export function HomeExperience({
  texts,
  controls,
  sidebar,
  children,
}: {
  texts: HomeTexts;
  controls: ReactNode;
  /** The public menu, beside the page (a bar at the bottom on phones). */
  sidebar: ReactNode;
  children: ReactNode;
}) {
  const t = texts.main.copy;
  return (
    <div className="z2h dark flex min-h-dvh flex-1 flex-col md:flex-row">
      {sidebar}
      <div className="relative flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <div aria-hidden className="z2h-aurora">
          <i />
          <i />
          <i />
          <i />
        </div>
        {FLOATERS.map(([glyph, left, delay, tone]) => (
          <span
            key={`${glyph}-${left}`}
            aria-hidden
            className="z2h-floater"
            data-tone={tone}
            style={{ left: `${left}%`, animationDelay: `${delay}s` }}
          >
            {glyph}
          </span>
        ))}

        <header className="relative z-30 flex flex-wrap items-center justify-end gap-2 p-4">
          {controls}
        </header>

        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 pb-10">
          <h1 className="sr-only">{t.brand}</h1>
          <div className="z2h-logo-wrap w-full max-w-64">
            <Image
              src="/brand/wordmark-512.webp"
              alt=""
              width={512}
              height={335}
              priority
              unoptimized
              className="z2h-logo h-auto w-full"
            />
          </div>
          <p className="z2h-rise max-w-xl text-center text-[var(--z-soft)]">{t.tagline}</p>

          {children}

          <SchoolStrip texts={texts} />
          <footer className="mt-auto flex flex-col items-center gap-3 pt-6 text-center text-sm text-[var(--z-soft)]">
            <div className="w-full max-w-xs md:hidden">
              <InstallApp />
            </div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#13284a] py-1.5 ps-1.5 pe-5 text-[#dbe4f5]">
              <Image
                src="/brand/designer.webp"
                alt=""
                width={48}
                height={48}
                className="size-12 rounded-full border-2 border-[var(--z-gold)] object-cover"
              />
              <span className="flex flex-col text-start leading-snug">
                <span>
                  {t.designedBy} <strong className="text-white">{t.designer}</strong>
                </span>
                <span
                  lang={texts.other.lang}
                  dir={texts.other.lang === "ar" ? "rtl" : "ltr"}
                  className="block font-semibold text-white"
                >
                  {texts.other.copy.designer}
                </span>
              </span>
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
