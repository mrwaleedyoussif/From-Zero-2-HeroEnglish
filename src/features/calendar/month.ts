/**
 * A month as a calendar shows it: whole weeks from Sunday (the school week here starts on
 * Sunday), so the first and last rows may hold days of the months beside it. Days are plain
 * "YYYY-MM-DD" texts: a due date is a day on the wall, not a moment in a time zone.
 */
export interface MonthGrid {
  /** "2026-12". */
  month: string;
  prev: string;
  next: string;
  first: string;
  last: string;
  weeks: { day: string; inMonth: boolean }[][];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

/** "2026-12" when it is a real month, else the month of `today` ("YYYY-MM-DD"). */
export function monthOf(asked: string | undefined, today: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(asked ?? "");
  const ok = m && Number(m[1]) >= 2020 && Number(m[1]) <= 2100 && Number(m[2]) >= 1;
  return ok && Number(m[2]) <= 12 ? `${m[1]}-${m[2]}` : today.slice(0, 7);
}

export function monthGrid(month: string): MonthGrid {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7)) - 1;
  const first = utc(y, m, 1);
  const last = utc(y, m + 1, 0);
  const start = utc(y, m, 1 - first.getUTCDay());
  const weeks: MonthGrid["weeks"] = [];
  for (let d = start; d <= last;) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push({ day: iso(d), inMonth: d.getUTCMonth() === m });
      d = utc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    }
    weeks.push(week);
  }
  return {
    month,
    prev: iso(utc(y, m - 1, 1)).slice(0, 7),
    next: iso(utc(y, m + 1, 1)).slice(0, 7),
    first: iso(first),
    last: iso(last),
    weeks,
  };
}

/** The day ("YYYY-MM-DD") a moment falls on in a time zone. */
export function dayIn(zone: string, moment: Date | string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(moment));
  return parts.slice(0, 10);
}
