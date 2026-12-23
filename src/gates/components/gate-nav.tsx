import { getTranslations } from "next-intl/server";
import type { Actor } from "@/lib/auth/session";
import type { GateConfig } from "../types";
import { navBadges } from "../nav-badges";
import { menuLabel } from "../merge-sections";
import { menuFor } from "../person-menu";
import { GateSidebar } from "./gate-sidebar";
import { SidebarExtras } from "./sidebar-extras";

/** "Omar Saleh" → "OS" (works for Arabic names too). */
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0] ?? "")
    .join("")
    .toUpperCase();

/** The person's one menu: home, their first gate's pages, then a section for each other gate. */
export async function GateNav({ gates, actor }: { gates: readonly GateConfig[]; actor: Actor }) {
  const t = await getTranslations("Registry");
  const tg = await getTranslations("Gates");
  const [first] = gates;
  const sections = await menuFor(actor, gates);
  if (!first || sections.length === 0) return null;
  const badges = await navBadges(actor, first.key);
  const name = actor.effective.full_name;
  const blocks = first.sidebar ?? [];

  return (
    <GateSidebar
      labels={{
        nav: tg("navLabel"),
        collapse: tg("collapse"),
        expand: tg("expand"),
        more: tg("more"),
        shortcuts: tg("shortcuts"),
      }}
      profile={{ initials: initials(name), name, line: t(`gate.${first.key}`) }}
      extra={{
        top: <SidebarExtras blocks={blocks.filter((b) => b === "continue")} actor={actor} />,
        bottom: <SidebarExtras blocks={blocks.filter((b) => b !== "continue")} actor={actor} />,
      }}
      items={[
        { href: "/home", label: tg("home"), icon: "home", main: true },
        ...sections.flatMap(({ gate, items }) =>
          items.map((item) => ({
            href: item.href,
            label: t(menuLabel(gate, item)),
            icon: item.key.split(".").at(-1) ?? "",
            section: gate.key === first.key ? undefined : t(`gate.${gate.key}`),
            badge: badges[item.key],
            // The bar holds the main pages of the person's first gate only, so it stays short.
            main: gate.key === first.key && item.main,
          })),
        ),
      ]}
    />
  );
}
