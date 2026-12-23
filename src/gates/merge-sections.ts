import type { GateConfig, GateNavItem } from "./types";

export interface MenuSection {
  gate: GateConfig;
  items: GateNavItem[];
}

/** The name of a page in the menu: a further area's own first page is called after the area. */
export const menuLabel = (gate: GateConfig, item: GateNavItem): string =>
  item.href === gate.basePath ? `gate.${gate.key}` : item.key;

const kind = (key: string) => key.split(".").at(-1) ?? key;

/**
 * Several gates' menus as one. The first gate's own dashboard is the home page everyone lands
 * on, so its link goes; pages that are the same everywhere (messages, calendar) appear once.
 */
export function mergeSections(all: readonly MenuSection[]): MenuSection[] {
  const seen = new Set<string>();
  return all
    .map(({ gate, items }, at) => ({
      gate,
      items: items.filter((item) => {
        if (at === 0 && item.href === gate.basePath) return false;
        if (!item.shared) return true;
        if (seen.has(kind(item.key))) return false;
        seen.add(kind(item.key));
        return true;
      }),
    }))
    .filter((s) => s.items.length > 0);
}
