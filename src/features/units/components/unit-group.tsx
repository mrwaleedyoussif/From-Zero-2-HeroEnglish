import { ChevronDown, CircleCheck, Send } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { groupLessons, type Grouped } from "../lessons";
import type { UnitCard as Card } from "../queries";
import { UnitCard } from "./unit-card";

const summary =
  "unit-option flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden";

/**
 * A level's units, each with its lessons under it. A unit made of lessons opens to show them;
 * a unit that is one piece opens to show its parts. The unit the learner is on starts open.
 */
export async function UnitGroups({
  strand,
  units,
  current,
  assign = false,
}: {
  strand: string;
  units: Card[];
  /** The lesson or unit to carry on with: its unit is shown open. */
  current?: string;
  /** For teachers: an "Assign" button beside every lesson. */
  assign?: boolean;
}) {
  const t = await getTranslations("Units");
  const items = groupLessons(units);
  const books = new Set(units.map((u) => u.lessonOf?.level).filter((l) => l !== undefined));
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) =>
        "lessons" in item ? (
          <li key={item.key}>
            <LessonUnit
              strand={strand}
              g={item}
              book={books.size > 1}
              current={current}
              assign={assign}
            />
          </li>
        ) : item.parts.length > 1 && !item.locked ? (
          <li key={item.id} data-unit-group={item.id} className="flex flex-col gap-2">
            <UnitCard strand={strand} u={item} />
            {assign && <AssignLink id={item.id} label={t("assignThis")} />}
            <ol
              aria-label={t("lessonsCount", { n: item.parts.length })}
              className="flex flex-wrap gap-2 ps-4"
            >
              {item.parts.map((part, i) => (
                <li key={part}>
                  <Link
                    href={`/student/units/${strand}/${item.id}#part-${part}`}
                    data-unit-part={part}
                    className="unit-option flex min-h-11 items-center gap-2 rounded-full py-1 ps-1.5 pe-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="unit-chip flex size-8 shrink-0 items-center justify-center rounded-full font-bold">
                      {i + 1}
                    </span>
                    <span className="font-semibold">{t(`parts.${part}`)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </li>
        ) : (
          <li key={item.id} className="flex flex-col gap-1">
            <UnitCard strand={strand} u={item} />
            {assign && <AssignLink id={item.id} label={t("assignThis")} />}
          </li>
        ),
      )}
    </ul>
  );
}

async function LessonUnit({
  strand,
  g,
  book,
  current,
  assign,
}: {
  strand: string;
  g: Grouped<Card>;
  book: boolean;
  current?: string;
  assign: boolean;
}) {
  const t = await getTranslations("Units");
  const done = g.lessons.filter((l) => l.done).length;
  const all = done === g.lessons.length;
  const open = g.lessons.some((l) => l.id === current);
  return (
    <details
      data-unit-group={g.key}
      id={open ? "unit-open" : undefined}
      open={open}
      className="group scroll-mt-24"
    >
      <summary className={summary}>
        <span className="unit-chip flex size-[52px] shrink-0 items-center justify-center rounded-full text-lg font-extrabold">
          {g.of.unit}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-bold text-muted-foreground">
            {book && g.of.level !== undefined && `${t("bookLevel", { n: g.of.level })} · `}
            {t("unitN", { n: g.of.unit })} · {t("lessonsDone", { done, total: g.lessons.length })}
          </span>
          <span className="font-semibold">{g.of.title ?? t("unitN", { n: g.of.unit })}</span>
        </span>
        {all && <CircleCheck aria-label={t("done")} className="size-6 shrink-0 text-success" />}
        <ChevronDown aria-hidden className="size-5 shrink-0 group-open:rotate-180" />
      </summary>
      <ol className="mt-2 grid gap-2 ps-4 sm:grid-cols-2 xl:grid-cols-3">
        {g.lessons.map((l) => (
          <li key={l.id} className="flex flex-col gap-1">
            <UnitCard strand={strand} u={l} />
            {assign && <AssignLink id={l.id} label={t("assignThis")} />}
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Beside a lesson, for teachers: straight to "Assign lessons" with this lesson ticked. */
function AssignLink({ id, label }: { id: string; label: string }) {
  return (
    <Link
      href={`/teacher/assign?unit=${id}`}
      data-assign-lesson={id}
      className="inline-flex min-h-9 items-center gap-1.5 self-end rounded-full border border-border bg-background px-3 text-sm font-semibold hover:bg-muted"
    >
      <Send aria-hidden className="size-4" />
      {label}
    </Link>
  );
}
