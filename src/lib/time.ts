// All clinic time maths runs in Asia/Jerusalem, whatever the device time zone is.
import { AFTER_SHABBAT_MINUTES, shabbatEndUtc } from "./motzash";

export const TZ = "Asia/Jerusalem";
const dtf = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export type Range = { start: number; end: number }; // minutes from midnight
export type Busy = { start: number; end: number }; // epoch ms
export type HoursRow = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_working: boolean;
};
export type SpecialRow = {
  date: string;
  start_time: string;
  end_time: string;
  is_working: boolean;
};
export type Slot = { minutes: number; iso: string };
/** A stored decision for one date: closed (festival, eve, chol hamoed) or opened by the manager. */
export type ClosedRow = {
  date: string;
  is_closed: boolean;
  kind?: string;
  reason?: string;
  /** Sent to visitors in place of the manager's kind and reason. */
  holy?: boolean;
};

export function ilParts(d: Date | number | string) {
  const p: Record<string, string> = {};
  for (const x of dtf.formatToParts(typeof d === "string" ? new Date(d) : d)) p[x.type] = x.value;
  return {
    date: `${p["year"]}-${p["month"]}-${p["day"]}`,
    minutes: Number(p["hour"]) * 60 + Number(p["minute"]),
  };
}
export const todayIl = (now = Date.now()) => ilParts(now).date;
export function toMin(t: string) {
  const [h = "0", m = "0"] = t.split(":");
  return Number(h) * 60 + Number(m);
}
export function fmtMin(m: number) {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function ymd(date: string): [number, number, number] {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return [y, m, d];
}
export function addDays(date: string, n: number) {
  const [y, m, d] = ymd(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function dayOfWeek(date: string) {
  const [y, m, d] = ymd(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
/** The instant at which the clinic's clock shows `minutes` past midnight on `date`. */
export function zonedToUtc(date: string, minutes: number): Date {
  const [y, m, d] = ymd(date);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  const offset = (ts: number) => {
    const p = ilParts(ts);
    const [py, pm, pd] = ymd(p.date);
    return Date.UTC(py, pm - 1, pd, 0, p.minutes) - ts;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first));
}
/** A stored decision wins; without one, Shabbat is closed. Mirrors public.is_closed_date in the database. */
export function isClosedDate(date: string, closed: ClosedRow[]) {
  const row = closed.find((c) => c.date === date);
  return row ? row.is_closed : dayOfWeek(date) === 6;
}
/** A festival day or chol hamoed, by the stored kind and reason. */
export function isHolyRow(row: ClosedRow) {
  if (row.holy !== undefined) return row.holy;
  if (row.kind === "holiday" || row.kind === "chol_hamoed") return true;
  // Two "eve" days are themselves chol hamoed.
  return row.kind === "eve" && /הושענא|שביעי של פסח/.test(row.reason ?? "");
}
/** What the public site gets about a closed date: enough to offer the right hours, without the manager's notes. */
export const publicClosedRow = (row: ClosedRow): ClosedRow => ({
  date: row.date,
  is_closed: row.is_closed,
  holy: isHolyRow(row),
});
/** A Saturday night that leads into a festival day or chol hamoed takes no appointments, even if the date was opened. */
function holyNight(saturday: string, closed: ClosedRow[]) {
  const sunday = addDays(saturday, 1);
  const row = closed.find((c) => c.date === sunday);
  return !!row && isHolyRow(row);
}
/**
 * The earliest minute an appointment may start on a Saturday: an hour after Shabbat ends, rounded up to the next
 * 15-minute step. `null` for any other day. Mirrored in the database by docs/motzash-guard.sql.
 */
export function motzashFrom(date: string): number | null {
  if (dayOfWeek(date) !== 6) return null;
  const step = 15 * 60000;
  const at = shabbatEndUtc(date) + AFTER_SHABBAT_MINUTES * 60000;
  return ilParts(Math.ceil(at / step) * step).minutes;
}
/** What the manager is told about a Saturday night, or "" for any other day. */
export function motzashNote(date: string, closed: ClosedRow[]) {
  const from = motzashFrom(date);
  if (from === null) return "";
  return holyNight(date, closed)
    ? "אין תורים: ליל חג או חול המועד"
    : `תורים רק מ־${fmtMin(from)} (שעה אחרי צאת השבת בר״ת)`;
}
/** Why an appointment may not start at this instant, or null. Nobody can override it, the manager included. */
export function motzashProblem(start: string, closed: ClosedRow[]) {
  const { date, minutes } = ilParts(start);
  const from = motzashFrom(date);
  if (from === null) return null;
  if (holyNight(date, closed)) return "במוצ״ש הזה מתחיל חג או חול המועד, ואי אפשר לקבוע בו תור.";
  return minutes < from
    ? `במוצ״ש הזה אפשר לקבוע תור רק מ־${fmtMin(from)}, שעה אחרי צאת השבת.`
    : null;
}
/** Special hours for a date replace the weekly hours of that weekday. A closed date has no hours at all. */
export function windowsFor(
  date: string,
  hours: HoursRow[],
  special: SpecialRow[],
  closed?: ClosedRow[],
): Range[] {
  if (closed && isClosedDate(date, closed)) return [];
  const sp = special.filter((s) => s.date === date);
  const rows = sp.length
    ? sp.filter((s) => s.is_working)
    : hours.filter((h) => h.day_of_week === dayOfWeek(date) && h.is_working);
  const windows = rows
    .map((r) => ({ start: toMin(r.start_time), end: toMin(r.end_time) }))
    .sort((a, b) => a.start - b.start);
  const from = motzashFrom(date);
  if (from === null) return windows;
  if (closed && holyNight(date, closed)) return [];
  return windows
    .map((w) => ({ start: Math.max(w.start, from), end: w.end }))
    .filter((w) => w.end > w.start);
}
/** Bookable starts: 15-minute steps, ending inside a window, not overlapping busy time, in the future and within 60 days. */
export function slotsFor(
  date: string,
  duration: number,
  windows: Range[],
  busy: Busy[],
  now: number,
): Slot[] {
  const out: Slot[] = [];
  const max = now + 60 * 86400000;
  for (const w of windows) {
    for (let m = Math.ceil(w.start / 15) * 15; m + duration <= w.end; m += 15) {
      const s = zonedToUtc(date, m).getTime();
      const e = s + duration * 60000;
      const ps = ilParts(s),
        pe = ilParts(e);
      if (ps.date !== date || ps.minutes !== m || pe.date !== date || pe.minutes > w.end) continue; // clock change
      if (s <= now || s > max) continue;
      if (busy.some((b) => b.start < e && b.end > s)) continue;
      out.push({ minutes: m, iso: new Date(s).toISOString() });
    }
  }
  return out;
}
/** The clinic's usual hours are a morning round (until 14:30) and an evening round (from 19:00). */
const MORNING_END = 14 * 60 + 30;
const EVENING_START = 19 * 60;
export type DayPart = "בוקר" | "צהריים" | "ערב";
/** The tab a free time is listed under. Saturday night is always evening, even when Shabbat ends early. */
export function groupOf(slot: { minutes: number; iso: string }): DayPart {
  if (dayOfWeek(ilParts(slot.iso).date) === 6) return "ערב";
  if (slot.minutes < MORNING_END) return "בוקר";
  return slot.minutes >= EVENING_START ? "ערב" : "צהריים";
}
export function insideWindows(startMin: number, endMin: number, windows: Range[]) {
  return windows.some((w) => startMin >= w.start && endMin <= w.end);
}

const dLong = new Intl.DateTimeFormat("he-IL", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
});
const dShort = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, day: "numeric", month: "numeric" });
const dWeekday = new Intl.DateTimeFormat("he-IL", { timeZone: TZ, weekday: "long" });
/** The clinic works on Saturday only after Shabbat ends, so the day is shown as "מוצ״ש". */
const motzash = (text: string) => text.replace(/(יום )?שבת/, "מוצ״ש");
export const showReason = (reason: string) => (reason === "שבת" ? "מוצ״ש" : reason);
export const fmtDate = (v: string | number | Date) => motzash(dLong.format(new Date(v)));
export const fmtTime = (v: string | number | Date) => fmtMin(ilParts(new Date(v)).minutes);
export const fmtDay = (date: string) => motzash(dLong.format(zonedToUtc(date, 720)));
export const fmtDayShort = (date: string) => dShort.format(zonedToUtc(date, 720));
export const fmtWeekday = (date: string) => motzash(dWeekday.format(zonedToUtc(date, 720)));
export const fmtPrice = (n: number) => `₪${Number(n).toLocaleString("he-IL")}`;
/** Local Israeli form. Phones often autofill +972, which would otherwise be refused. */
export const normPhone = (p: string) =>
  p.replace(/[\s\-().\u200e\u200f]/g, "").replace(/^(\+972|00972|972)0?/, "0");
export const validPhone = (p: string) => /^0[2-9][0-9]{7,8}$/.test(normPhone(p));
export const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "מוצ״ש"];
export const dayLabel = (d: number) => (d === 6 ? "מוצ״ש" : `יום ${dayNames[d]}`);

export function buildIcs(a: {
  id: string;
  title: string;
  start: string;
  end: string;
  location?: string;
  description?: string;
}) {
  const f = (v: string) =>
    new Date(v)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const esc = (v: string) => v.replace(/([,;\\])/g, "\\$1");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sabarina//Booking//HE",
    "BEGIN:VEVENT",
    `UID:${a.id}@sabarina`,
    `DTSTAMP:${f(new Date().toISOString())}`,
    `DTSTART:${f(a.start)}`,
    `DTEND:${f(a.end)}`,
    `SUMMARY:${esc(a.title)}`,
    ...(a.location ? [`LOCATION:${esc(a.location)}`] : []),
    ...(a.description ? [`DESCRIPTION:${esc(a.description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
export function googleCalendarUrl(a: {
  title: string;
  start: string;
  end: string;
  location?: string;
  description?: string;
}) {
  const f = (v: string) =>
    new Date(v)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: a.title,
    dates: `${f(a.start)}/${f(a.end)}`,
    ...(a.location ? { location: a.location } : {}),
    ...(a.description ? { details: a.description } : {}),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
export function downloadIcs(a: Parameters<typeof buildIcs>[0]) {
  const url = URL.createObjectURL(new Blob([buildIcs(a)], { type: "text/calendar;charset=utf-8" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = "sabarina.ics";
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** A calendar widget works with device-local dates; these carry a plain "YYYY-MM-DD" in and out of it. */
export const toLocal = (date: string) => {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const fromLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** "Good morning" and its sisters, by the hour in Israel. */
export function dayGreeting(now: number | Date = Date.now()) {
  const hour = ilParts(now).minutes / 60;
  if (hour >= 5 && hour < 12) return "בוקר טוב";
  if (hour >= 12 && hour < 17) return "צהריים טובים";
  if (hour >= 17 && hour < 21) return "ערב טוב";
  return "לילה טוב";
}
