"use client";

import { PassageDock } from "@/features/units/components/passage-dock";
import { Rich } from "@/components/rich";
import type { PublicSection } from "../schema";

type Group = PublicSection["groups"][number];

/** A reading text of a mock exam: beside its questions on wide screens, kept in view. */
export function MockText({ group }: { group: Group }) {
  if (!group.text) return null;
  return (
    <div
      dir="ltr"
      data-mock-text={group.id}
      className="unit-sticky-text flex flex-col gap-2 text-start text-lg leading-relaxed"
    >
      {group.text.paragraphs.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          <Rich text={p} />
        </p>
      ))}
    </div>
  );
}

/** On narrow screens: "Show the text" brings back the text the learner scrolled past. */
export function MockDock({ groups }: { groups: Group[] }) {
  return (
    <PassageDock
      className="lg:hidden"
      area="[data-mock-group]"
      texts={groups.flatMap((g) =>
        g.text ? [{ anchor: `[data-mock-text="${g.id}"]`, ...g.text }] : [],
      )}
    />
  );
}
