import "server-only";
import { getTranslations } from "next-intl/server";
import { menuLabel } from "@/gates/merge-sections";
import { menuFor } from "@/gates/person-menu";
import type { GateConfig } from "@/gates/types";
import type { Actor } from "@/lib/auth/session";

export interface FindPage {
  href: string;
  label: string;
  /** The portal a page belongs to ("Teaching"), shown when a person has several. */
  gate: string;
}

/** Every page in the person's menu, across the portals they may enter. */
export async function findablePages(
  actor: Actor,
  gates: readonly GateConfig[],
): Promise<FindPage[]> {
  const t = await getTranslations("Registry");
  const pages: FindPage[] = [];
  for (const { gate, items } of await menuFor(actor, gates))
    for (const item of items)
      pages.push({ href: item.href, label: t(menuLabel(gate, item)), gate: t(`gate.${gate.key}`) });
  return pages;
}
