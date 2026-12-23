"use client";

import { ChevronDown } from "lucide-react";
import { type NavLink, NavItem } from "./gate-nav-links";

/** The menu's links: the person's own pages, then each further gate's under its name. */
export function SideList({
  items,
  current,
}: {
  items: readonly NavLink[];
  current: string | undefined;
}) {
  const sections = [...new Set(items.flatMap((i) => i.section ?? []))];
  const links = (list: readonly NavLink[]) =>
    list.map((item) => (
      <NavItem key={item.href} item={item} current={item.href === current} shape="side" />
    ));
  return (
    <>
      {links(items.filter((i) => !i.section))}
      {sections.map((name) => {
        const own = items.filter((i) => i.section === name);
        const here = own.some((i) => i.href === current);
        return (
          // The section of the open page starts open (a new key when that changes).
          <details key={`${name}-${here}`} open={here} data-side-section className="group">
            <summary className="side-item flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-2.5 text-sm font-bold text-[#f6dc9c]">
              {name}
              <ChevronDown
                aria-hidden
                className="size-4 transition-transform group-open:rotate-180"
              />
            </summary>
            {links(own)}
          </details>
        );
      })}
    </>
  );
}
