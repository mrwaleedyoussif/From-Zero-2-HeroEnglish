import { ChevronDown, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Actor } from "@/lib/auth/session";
import { navBadges } from "../nav-badges";
import { type MenuSection, menuLabel } from "../merge-sections";
import { menuFor } from "../person-menu";
import type { GateConfig, GateNavItem } from "../types";
import { hueOf, ICONS } from "./nav-icons";

/** Messages and the calendar belong to everyone: they stand first, under no heading. */
const groupOf = (item: GateNavItem) => (item.shared ? undefined : item.group);

/**
 * What this person is allowed to use, as cards: the pages of their first gate, then one closed
 * section for each further gate. Change their permissions and the cards change with them.
 */
export async function HomeCards({ gates, actor }: { gates: readonly GateConfig[]; actor: Actor }) {
  const t = await getTranslations("Registry");
  const tg = await getTranslations("Gates.groups");
  const [first, ...more] = await menuFor(actor, gates);
  if (!first) return null;
  const badges = await navBadges(actor, first.gate.key);
  const grid = (items: readonly GateNavItem[], gate: GateConfig) => (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {items.map((item) => {
        const icon = item.key.split(".").at(-1) ?? "";
        const Icon = ICONS[icon] ?? Sparkles;
        const badge = badges[item.key];
        return (
          <li key={item.key} className="flex">
            <Link
              href={item.href}
              data-home-card={item.href}
              className="relative flex min-h-16 w-full items-center gap-2 rounded-2xl border border-border bg-card p-2.5 text-card-foreground shadow-sm transition-shadow outline-none hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:p-3"
            >
              <span
                aria-hidden
                data-hue={hueOf(icon)}
                className="icon-tile size-9 shrink-0 rounded-xl sm:size-10 [&_svg]:size-5"
              >
                <Icon />
              </span>
              <span className="min-w-0 flex-1 text-sm leading-snug font-semibold break-words">
                {t(menuLabel(gate, item))}
              </span>
              {badge && (
                <span className="absolute -end-1.5 -top-1.5 min-w-6 rounded-full bg-[#be123c] px-1.5 text-center text-xs leading-6 font-bold text-white">
                  {badge.n > 99 ? "99+" : badge.n}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  // A long list (the Owner's) comes under small headings: People, School setup, Content…
  const cards = ({ gate, items }: MenuSection) =>
    [...new Set(items.map(groupOf))].map((group) => (
      <section key={group ?? "main"} className="flex flex-col gap-2 not-first:mt-3">
        {group && <h2 className="text-sm font-bold text-muted-foreground">{tg(group)}</h2>}
        {grid(
          items.filter((i) => groupOf(i) === group),
          gate,
        )}
      </section>
    ));

  return (
    <div className="flex flex-col gap-3 print:hidden" data-home-cards>
      {cards(first)}
      {more.map((section) => (
        <details
          key={section.gate.key}
          data-home-section={section.gate.key}
          className="group rounded-2xl border border-border bg-card/60"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-2xl px-4 font-bold">
            {t(`gate.${section.gate.key}`)}
            <ChevronDown
              aria-hidden
              className="size-5 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="p-3 pt-1">{cards(section)}</div>
        </details>
      ))}
    </div>
  );
}
