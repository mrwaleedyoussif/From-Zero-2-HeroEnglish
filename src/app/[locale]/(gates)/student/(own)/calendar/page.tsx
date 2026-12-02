import { setRequestLocale } from "next-intl/server";
import { CalendarView } from "@/features/calendar/components/calendar-view";
import { learnerEvents } from "@/features/calendar/events";
import { monthGrid, monthOf } from "@/features/calendar/month";
import { requirePermission } from "@/lib/auth/guard";
import { localDay } from "@/lib/time";

/** The month's tasks on their dates. */
export default async function StudentCalendarPage({
  params,
  searchParams,
}: PageProps<"/[locale]/student/calendar">) {
  const { locale } = await params;
  const { month } = await searchParams;
  setRequestLocale(locale);
  const actor = await requirePermission(locale, "gate:student", "page.student.calendar");
  const grid = monthGrid(monthOf(typeof month === "string" ? month : undefined, localDay()));
  const events = await learnerEvents(actor, grid.first, grid.last, locale);
  return <CalendarView base="/student/calendar" month={grid.month} events={events} staff={false} />;
}
