// The clinic's closed dates as the manager sees them. Pure, so the rule can be tested without a database.
import { addDays, dayOfWeek, ilParts, isClosedDate } from "./time";

export type ClosedDay = { date: string; reason: string; kind: string; is_closed: boolean };
export type CalendarDay = { date: string; reason: string; kind: string; closed: boolean };

/** Every Shabbat and every stored date (festival, eve, chol hamoed, manual) from `from` for `days` days, in date order. */
export function closedCalendar(from: string, days: number, rows: ClosedDay[]): CalendarDay[] {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const out: CalendarDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i),
      row = byDate.get(date);
    if (row) out.push({ date, reason: row.reason, kind: row.kind, closed: row.is_closed });
    else if (dayOfWeek(date) === 6)
      out.push({ date, reason: "שבת", kind: "shabbat", closed: true });
  }
  return out;
}

/** Confirmed appointments that fall on a closed date. They are never cancelled automatically, only shown to the manager. */
export function onClosedDates<T extends { start_time: string; status: string }>(
  appts: T[],
  rows: ClosedDay[],
): T[] {
  return appts.filter(
    (a) => a.status === "confirmed" && isClosedDate(ilParts(a.start_time).date, rows),
  );
}
