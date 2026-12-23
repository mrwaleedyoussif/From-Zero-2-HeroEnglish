/**
 * A gate is a portal (SPEC §4) — its own nav, theme and dashboard. Everyone signs in to one home
 * page (/home) and one menu, made of the gates they may enter: see person-menu.ts.
 * Entry is a permission (`gate:<key>`), never a role name, so the Owner controls it in
 * the Roles matrix. A gate can also be hidden with visibility key `gate.<key>`.
 */
export interface GateNavItem {
  /** Registry key (`nav.<gate>.<page>`); also the visibility key and the label key. */
  key: string;
  /** Path below the locale, e.g. "/teacher" or "/owner/users". */
  href: string;
  /** Optional extra permission needed to see this item. */
  permission?: string;
  /** Optional menu section (label key `Gates.groups.<group>`); consecutive items share one. */
  group?: string;
  /** A main page: one of the few shortcuts in the side menu (the task bar holds every page). */
  main?: boolean;
  /** The same page in every portal (messages, calendar): one link is enough in a person's menu. */
  shared?: boolean;
}

/** Blocks a gate may show above its menu (see gates/components/sidebar-extras.tsx). */
export type SidebarBlock = "continue" | "departments";

export interface GateConfig {
  key: string;
  basePath: `/${string}`;
  permission: `gate:${string}`;
  /** Lower = preferred landing gate when a user can enter several. */
  priority: number;
  theme: "staff" | "student";
  nav: readonly GateNavItem[];
  /** Extra blocks above the menu, in order. */
  sidebar?: readonly SidebarBlock[];
  /** Registry widget keys shown on the gate home, in order. */
  homeWidgets: readonly string[];
  /** Widgets left out while the person is new (nothing to show yet): see `isStarter`. */
  starterHides?: readonly string[];
  /** A learner with no level yet takes the placement test before entering (feature.placementFirst). */
  placementFirst?: boolean;
}

export function defineGate<const G extends GateConfig>(gate: G): G {
  return gate;
}
