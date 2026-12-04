"use client";

import { FileText, GraduationCap, Search, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import { type FindResult, quickFind } from "../actions";
import type { FindPage } from "../pages";

const norm = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
const row =
  "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Quick find, in every header: type a few letters to jump to a page of your menus, a person
 * you may see or a unit of your courses. Opens with the button, Ctrl+K or "/".
 */
export function QuickFind({ pages }: { pages: FindPage[] }) {
  const t = useTranslations("Find");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<FindResult & { for: string }>();
  const list = useRef<HTMLDivElement>(null);
  const several = new Set(pages.map((p) => p.gate)).size > 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      void quickFind(q, locale).then((r) => {
        if (r.ok && r.data) setFound({ ...r.data, for: q });
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [q, locale]);

  const matches = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const hit = pages.filter((p) => words.every((w) => norm(`${p.label} ${p.gate}`).includes(w)));
    return q ? hit.slice(0, 8) : hit;
  }, [pages, q]);
  const fresh = found && q.length >= 2 ? found : undefined;
  const nothing = q.length >= 2 && fresh?.for === q && !matches.length;
  const empty = nothing && !fresh?.people.length && !fresh?.units.length;
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  /** Arrow keys walk the results; Enter in the box opens the first one. */
  const walk = (e: React.KeyboardEvent) => {
    const links = [...(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    if (e.key === "ArrowDown") links[Math.min(at + 1, links.length - 1)]?.focus();
    else if (e.key === "ArrowUp") links[Math.max(at - 1, 0)]?.focus();
    else if (e.key === "Enter" && at < 0) links[0]?.click();
    else return;
    e.preventDefault();
  };
  const section = (
    title: string,
    icon: ReactNode,
    hits: { href: string; title: string; line: string }[],
  ) =>
    hits.length > 0 && (
      <section className="flex flex-col gap-1">
        <h3 className="px-3 text-xs font-semibold text-muted-foreground uppercase">{title}</h3>
        {hits.map((h) => (
          <Link key={h.href} href={h.href} onClick={close} className={row} data-find-hit={h.href}>
            {icon}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-semibold" dir="auto">
                {h.title}
              </span>
              {h.line && <span className="truncate text-xs text-muted-foreground">{h.line}</span>}
            </span>
          </Link>
        ))}
      </section>
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-quick-find
        aria-label={t("open")}
        title={t("open")}
        className="inline-flex size-10 items-center justify-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
      >
        <Search aria-hidden className="size-5" />
      </button>
      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
        <DialogContent className="top-[12%] flex max-h-[76dvh] translate-y-0 flex-col gap-3 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("help")}</DialogDescription>
          </DialogHeader>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={walk}
            placeholder={t("placeholder")}
            aria-label={t("title")}
            autoComplete="off"
            data-find-input
            className="min-h-12 rounded-xl border-2 border-input bg-background px-4 text-lg outline-none focus-visible:border-primary"
          />
          <div
            ref={list}
            onKeyDown={walk}
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
            data-find-results
          >
            {section(
              t("pages"),
              <FileText aria-hidden className="size-5 shrink-0 text-muted-foreground" />,
              matches.map((p) => ({ href: p.href, title: p.label, line: several ? p.gate : "" })),
            )}
            {section(
              t("people"),
              <UserRound aria-hidden className="size-5 shrink-0 text-muted-foreground" />,
              fresh?.people ?? [],
            )}
            {section(
              t("units"),
              <GraduationCap aria-hidden className="size-5 shrink-0 text-muted-foreground" />,
              fresh?.units ?? [],
            )}
            {empty && (
              <p className="px-3 text-muted-foreground" role="status" data-find-empty>
                {t("nothing", { query: q })}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
