import { BookOpen, ChevronLeft, ChevronRight, CircleCheck, Layers, Library } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Link } from "@/i18n/navigation";
import { localDay } from "@/lib/time";
import type { CalendarEvent } from "../events";
import { monthGrid } from "../month";

const ICON = { unit: Library, course: Layers, lesson: BookOpen } as const;
const at = (day: string) => new Date(`${day}T12:00:00Z`);

function Event({ e, students }: { e: CalendarEvent; students: (n: number) => string }) {
  const Icon = ICON[e.kind];
  return (
    <Link
      href={e.href}
      data-event={e.kind}
      data-done={e.done ? "" : undefined}
      className="flex items-start gap-1.5 rounded-lg border border-border bg-background px-2 py-1 text-start text-xs font-medium hover:border-primary data-[done]:opacity-70"
    >
      {e.done ? (
        <CircleCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-success" />
      ) : (
        <Icon aria-hidden className="mt-0.5 size-3.5 shrink-0 text-primary" />
      )}
      <span className="min-w-0 break-words">
        {e.title}
        {e.classCode && (
          <span className="block font-normal text-muted-foreground">
            {e.classCode}
            {e.students ? ` · ${students(e.students)}` : ""}
          </span>
        )}
      </span>
    </Link>
  );
}

/**
 * A month of tasks: a grid on wide screens, a list of the days that have something on narrow
 * ones. Learners see what they have to do; staff see what was set for their students.
 */
export async function CalendarView({
  base,
  month,
  events,
  staff,
}: {
  /** This page's address, e.g. "/student/calendar". */
  base: string;
  month: string;
  events: CalendarEvent[];
  staff: boolean;
}) {
  const t = await getTranslations("Calendar");
  const format = await getFormatter();
  const grid = monthGrid(month);
  const today = localDay();
  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of events) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  const students = (n: number) => t("students", { n });
  const name = format.dateTime(at(grid.first), { month: "long", year: "numeric", timeZone: "UTC" });
  const days = grid.weeks.flat().filter((d) => d.inMonth && byDay.has(d.day));
  const arrow =
    "inline-flex size-11 items-center justify-center rounded-full border-2 border-border bg-card";

  return (
    <>
      <PageHeader title={t("title")} description={t(staff ? "introStaff" : "introLearner")} />
      <div className="flex flex-wrap items-center gap-3" data-calendar={month}>
        <Link href={`${base}?month=${grid.prev}`} aria-label={t("previous")} className={arrow}>
          <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
        </Link>
        <h2 className="min-w-40 text-center text-xl font-bold" aria-live="polite">
          {name}
        </h2>
        <Link href={`${base}?month=${grid.next}`} aria-label={t("next")} className={arrow}>
          <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
        </Link>
        {month !== today.slice(0, 7) && (
          <Link
            href={base}
            className="rounded-full border-2 border-border bg-card px-4 py-2 font-semibold"
          >
            {t("today")}
          </Link>
        )}
      </div>
      {events.length === 0 && (
        <p className="text-muted-foreground" data-calendar-empty>
          {t(staff ? "emptyStaff" : "emptyLearner")}
        </p>
      )}
      <table className="hidden w-full table-fixed border-separate border-spacing-1 md:table">
        <thead>
          <tr>
            {grid.weeks[0]?.map((d) => (
              <th
                key={d.day}
                scope="col"
                className="p-1 text-sm font-semibold text-muted-foreground"
              >
                {format.dateTime(at(d.day), { weekday: "short", timeZone: "UTC" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.weeks.map((week) => (
            <tr key={week[0]?.day}>
              {week.map((d) => (
                <td
                  key={d.day}
                  data-day={d.day}
                  data-today={d.day === today ? "" : undefined}
                  className={`h-28 rounded-xl border border-border p-1.5 align-top data-[today]:border-2 data-[today]:border-primary ${d.inMonth ? "bg-card" : "bg-muted/40 text-muted-foreground"}`}
                >
                  <p className="mb-1 text-sm font-bold">
                    {format.dateTime(at(d.day), { day: "numeric", timeZone: "UTC" })}
                  </p>
                  <div className="flex flex-col gap-1">
                    {d.inMonth &&
                      (byDay.get(d.day) ?? []).map((e, i) => (
                        <Event key={i} e={e} students={students} />
                      ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ol className="flex flex-col gap-3 md:hidden">
        {days.map((d) => (
          <li
            key={d.day}
            data-list-day={d.day}
            className="rounded-2xl border border-border bg-card p-3"
          >
            <p className="mb-2 font-bold">
              {format.dateTime(at(d.day), {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "UTC",
              })}
              {d.day === today && ` · ${t("todayMark")}`}
            </p>
            <div className="flex flex-col gap-1.5">
              {(byDay.get(d.day) ?? []).map((e, i) => (
                <Event key={i} e={e} students={students} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}
