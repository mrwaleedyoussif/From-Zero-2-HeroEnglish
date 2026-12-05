import type { ReactNode } from "react";
import { AppNav } from "@/components/app-nav";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PublicSidebar } from "@/components/public-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import "@/features/home/home.css";
import "@/features/home/home-cards.css";
import "@/features/auth/components/auth-shell.css";
import "../free-test.css";

/** The frame of the free placement test's pages, in the public pages' look. */
export function FreeShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="z2h fp dark flex min-h-dvh flex-1 flex-col md:flex-row">
      <div className="fp-noprint contents">
        <PublicSidebar />
      </div>
      <div className="relative flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <div aria-hidden className="z2h-aurora">
          <i />
          <i />
          <i />
          <i />
        </div>
        <header className="fp-noprint relative flex flex-wrap items-center justify-between gap-2 p-4">
          <AppNav />
          <div className="flex gap-2">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <main
          className={`relative mx-auto flex w-full flex-1 flex-col gap-5 px-4 pb-12 ${wide ? "max-w-4xl" : "max-w-2xl"}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
