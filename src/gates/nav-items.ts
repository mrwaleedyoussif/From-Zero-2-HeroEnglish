import "server-only";
import { canSomewhere } from "@/lib/auth/can";
import type { Actor } from "@/lib/auth/session";
import { isKnownKey } from "@/lib/registry";
import { visibleOnly } from "@/lib/visibility/server";
import type { GateConfig, GateNavItem } from "./types";

/** A gate's menu for one person: minus hidden items and ones they lack the permission for. */
export async function navItemsFor(actor: Actor, gate: GateConfig): Promise<GateNavItem[]> {
  // A link is shown only if its page is too: hiding `page.x` must not leave a link that 404s.
  const pageKey = (key: string) => {
    const page = key.replace(/^nav\./, "page.");
    return isKnownKey(page) ? page : key;
  };
  const shown = await visibleOnly(actor, gate.nav, (item) => item.key);
  const visible = await visibleOnly(actor, shown, (item) => pageKey(item.key));
  const items: GateNavItem[] = [];
  for (const item of visible) {
    if (!item.permission || (await canSomewhere(actor, item.permission))) items.push(item);
  }
  return items;
}
