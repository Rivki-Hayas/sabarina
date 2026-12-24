// Default closed days of the clinic by the Hebrew calendar, Israel schedule (one festival day).
// Used to build and to check the list stored in the database; the booking rule itself lives in the database.
import { HDate } from "@hebcal/hdate";

export type ClosedKind = "holiday" | "eve" | "chol_hamoed";
export type HolidayDay = { date: string; reason: string; kind: ClosedKind };

const iso = (day: number, month: string, year: number) => {
  const g = new HDate(day, month, year).greg();
  return `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, "0")}-${String(g.getDate()).padStart(2, "0")}`;
};
const span = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Festivals, their eves and chol hamoed of one Hebrew year, Tishrei to Sivan. The eve of Rosh Hashana (29 Elul) belongs to the year before. */
export function holidaysOfHebrewYear(year: number): HolidayDay[] {
  const d = (
    day: number,
    month: string,
    reason: string,
    kind: ClosedKind,
    y = year,
  ): HolidayDay => ({ date: iso(day, month, y), reason, kind });
  return [
    d(29, "Elul", "ערב ראש השנה", "eve", year - 1),
    d(1, "Tishrei", "ראש השנה", "holiday"),
    d(2, "Tishrei", "ראש השנה", "holiday"),
    d(9, "Tishrei", "ערב יום כיפור", "eve"),
    d(10, "Tishrei", "יום כיפור", "holiday"),
    d(14, "Tishrei", "ערב סוכות", "eve"),
    d(15, "Tishrei", "סוכות", "holiday"),
    ...span(16, 20).map((n) => d(n, "Tishrei", "חול המועד סוכות", "chol_hamoed")),
    d(21, "Tishrei", "הושענא רבה, ערב שמיני עצרת", "eve"),
    d(22, "Tishrei", "שמיני עצרת ושמחת תורה", "holiday"),
    d(14, "Nisan", "ערב פסח", "eve"),
    d(15, "Nisan", "פסח", "holiday"),
    ...span(16, 19).map((n) => d(n, "Nisan", "חול המועד פסח", "chol_hamoed")),
    d(20, "Nisan", "ערב שביעי של פסח", "eve"),
    d(21, "Nisan", "שביעי של פסח", "holiday"),
    d(5, "Sivan", "ערב שבועות", "eve"),
    d(6, "Sivan", "שבועות", "holiday"),
  ];
}
