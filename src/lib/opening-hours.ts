import { dayNames, type HoursRow } from "./time";

/** The weekly hours as short lines; neighbouring days with the same hours share a line. Shabbat is always closed. */
export function weeklyHours(hours: HoursRow[]): { days: string; hours: string }[] {
  const perDay = dayNames.map((_, d) => {
    const open = d === 6 ? [] : hours.filter((h) => h.day_of_week === d && h.is_working);
    const ranges = open.map((h) => `${h.start_time.slice(0, 5)}–${h.end_time.slice(0, 5)}`).sort();
    return ranges.join(", ") || "סגור";
  });
  const out: { from: number; to: number; hours: string }[] = [];
  perDay.forEach((text, d) => {
    const last = out[out.length - 1];
    if (last && last.hours === text) last.to = d;
    else out.push({ from: d, to: d, hours: text });
  });
  return out.map((g) => ({
    days: g.from === g.to ? `${dayNames[g.from]}` : `${dayNames[g.from]}–${dayNames[g.to]}`,
    hours: g.hours,
  }));
}
