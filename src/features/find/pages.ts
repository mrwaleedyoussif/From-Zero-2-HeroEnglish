import "server-only";
import { getTranslations } from "next-intl/server";
import { navItemsFor } from "@/gates/nav-items";
import type { GateConfig } from "@/gates/types";
import type { Actor } from "@/lib/auth/session";

export interface FindPage {
  href: string;
  label: string;
  /** The portal a page belongs to ("Teaching"), shown when a person has several. */
  gate: string;
}

/** Every page in the person's menus, across the portals they may enter. */
export async function findablePages(actor: Actor, gates: GateConfig[]): Promise<FindPage[]> {
  const t = await getTranslations("Registry");
  const pages: FindPage[] = [];
  for (const gate of gates)
    for (const item of await navItemsFor(actor, gate))
      pages.push({ href: item.href, label: t(item.key), gate: t(`gate.${gate.key}`) });
  return pages;
}
