import { setRequestLocale } from "next-intl/server";
import { CalendarView } from "@/features/calendar/components/calendar-view";
import { staffEvents } from "@/features/calendar/events";
import { monthGrid, monthOf } from "@/features/calendar/month";
import { requirePermission } from "@/lib/auth/guard";
import { localDay } from "@/lib/time";

/** The month's tasks on their dates (what was set for students). */
export default async function TeacherCalendarPage({
  params,
  searchParams,
}: PageProps<"/[locale]/teacher/calendar">) {
  const { locale } = await params;
  const { month } = await searchParams;
  setRequestLocale(locale);
  await requirePermission(locale, "gate:teacher", "page.teacher.calendar");
  const grid = monthGrid(monthOf(typeof month === "string" ? month : undefined, localDay()));
  const events = await staffEvents(grid.first, grid.last, locale);
  return <CalendarView base="/teacher/calendar" month={grid.month} events={events} staff={true} />;
}
