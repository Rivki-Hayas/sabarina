// Counts for the management summary cards. Pure, so the same numbers can be tested without a database.
import { addDays, dayOfWeek, ilParts } from "./time";

type Timed = { start_time: string; end_time: string; status: string };
export const weekStartOf = (date: string) => addDays(date, -dayOfWeek(date));

/** Confirmed appointments of today and of the clinic week (Sunday to Saturday) that contains today. */
export function summarize<T extends Timed>(appts: T[], today: string, now: number) {
  const start = weekStartOf(today);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), count: 0 }));
  let todayCount = 0,
    todayLeft = 0,
    weekCount = 0,
    weekLeft = 0;
  let next: T | null = null;
  const confirmed = appts
    .filter((a) => a.status === "confirmed")
    .sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time));
  for (const a of confirmed) {
    const date = ilParts(a.start_time).date;
    const slot = days.find((d) => d.date === date);
    if (!slot) continue;
    const ahead = Date.parse(a.end_time) > now;
    slot.count += 1;
    weekCount += 1;
    if (ahead) weekLeft += 1;
    if (date === today) {
      todayCount += 1;
      if (ahead) {
        todayLeft += 1;
        next ??= a;
      }
    }
  }
  return { days, todayCount, todayLeft, weekCount, weekLeft, next };
}
