// Management data access. Every call runs as the signed-in user; the database only answers verified administrators.
import { supabase } from "@/integrations/supabase/client";
import type { ClosedDay } from "./closed-days";
import {
  addDays,
  dayOfWeek,
  ilParts,
  todayIl,
  toMin,
  zonedToUtc,
  type HoursRow,
  type Range,
  type SpecialRow,
} from "./time";

export type AdminAppt = {
  id: string;
  service_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_notes: string | null;
  start_time: string;
  end_time: string;
  status: string;
  user_id: string | null;
  services: { name: string } | null;
};
export type Block = {
  id: string;
  start_datetime: string;
  end_datetime: string;
  reason: string | null;
};
export type AdminService = {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: number;
  is_active: boolean;
  suitable_for: string | null;
  preparation: string | null;
  aftercare: string | null;
  important_info: string | null;
  sort_order: number;
};
export type WorkRow = HoursRow & { id: string };
export type SpecRow = SpecialRow & { id: string };
const COLS =
  "id,service_id,customer_name,customer_phone,customer_notes,customer_email,start_time,end_time,status,user_id,services(name)";

export async function fetchAppts(fromIso: string, toIso: string) {
  const { data, error } = await supabase
    .from("appointments")
    .select(COLS)
    .lt("start_time", toIso)
    .gt("end_time", fromIso)
    .order("start_time")
    .limit(1000);
  if (error) throw error;
  return data as unknown as AdminAppt[];
}
export async function searchAppts(opts: {
  q: string;
  when: "upcoming" | "past" | "all";
  status: "confirmed" | "cancelled" | "all";
  serviceId: string;
}) {
  const now = new Date().toISOString();
  let query = supabase.from("appointments").select(COLS).limit(200);
  if (opts.when === "upcoming") query = query.gte("start_time", now).order("start_time");
  else if (opts.when === "past")
    query = query.lt("start_time", now).order("start_time", { ascending: false });
  else query = query.order("start_time", { ascending: false });
  if (opts.status !== "all") query = query.eq("status", opts.status);
  if (opts.serviceId) query = query.eq("service_id", opts.serviceId);
  const q = opts.q.replace(/[%,()*\\]/g, "").trim();
  if (q) query = query.or(`customer_name.ilike.%${q}%,customer_phone.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) throw error;
  return data as unknown as AdminAppt[];
}
export async function fetchBlocks(fromIso: string, toIso: string) {
  const { data, error } = await supabase
    .from("blocked_times")
    .select("id,start_datetime,end_datetime,reason")
    .lt("start_datetime", toIso)
    .gt("end_datetime", fromIso)
    .order("start_datetime")
    .limit(500);
  if (error) throw error;
  return data as Block[];
}
export async function fetchHours() {
  const [h, s, closed] = await Promise.all([
    supabase
      .from("working_hours")
      .select("id,day_of_week,start_time,end_time,is_working")
      .order("day_of_week")
      .order("start_time"),
    supabase
      .from("special_hours")
      .select("id,date,start_time,end_time,is_working")
      .gte("date", addDays(todayIl(), -1))
      .order("date")
      .order("start_time")
      .limit(500),
    fetchClosedDays(),
  ]);
  if (h.error) throw h.error;
  if (s.error) throw s.error;
  return { hours: h.data as WorkRow[], special: s.data as SpecRow[], closed };
}
/** Stored closed-day decisions from yesterday to a little over a year ahead. */
export async function fetchClosedDays() {
  const { data, error } = await supabase
    .from("closed_days")
    .select("date,reason,kind,is_closed")
    .gte("date", addDays(todayIl(), -1))
    .lte("date", addDays(todayIl(), 400))
    .order("date")
    .limit(500);
  if (error) throw error;
  return data as ClosedDay[];
}
export async function fetchServices() {
  const { data, error } = await supabase
    .from("services")
    .select(
      "id,name,description,duration_minutes,price,is_active,suitable_for,preparation,aftercare,important_info,sort_order",
    )
    .order("sort_order")
    .order("created_at");
  if (error) throw error;
  return data as AdminService[];
}
export const fetchFutureAppts = () =>
  fetchAppts(new Date().toISOString(), new Date(Date.now() + 400 * 86400000).toISOString()).then(
    (rows) => rows.filter((a) => a.status === "confirmed"),
  );

export function dbMessage(error: { code?: string; message: string }) {
  if (error.code === "23P01") return "השעה חופפת לתור אחר או לטווח שעות קיים. בחרי שעה אחרת.";
  // Two saves for the same hour at the same instant: the database refused one of them.
  if (error.code === "40P01") return "נעשה שינוי נוסף באותו רגע. רענני את היומן ונסי שוב.";
  if (error.code === "23514") return "בדקי את הפרטים: מספר הטלפון, השם או הזמנים אינם תקינים.";
  if (error.code === "42501") return "אין לך הרשאה לפעולה הזו.";
  if (error.code === "22023") return error.message;
  return "הפעולה נכשלה. בדקי את החיבור ונסי שוב.";
}
export const isoAt = (date: string, time: string) => zonedToUtc(date, toMin(time)).toISOString();
/** Minutes past midnight of an instant on a given clinic day, clamped to that day. */
export function minOn(ts: number, date: string) {
  const p = ilParts(ts);
  return p.date < date ? 0 : p.date > date ? 1440 : p.minutes;
}
/** Appointments of one weekday (without special hours) that no longer fit the given ranges. */
export function outsideWeekly(
  appts: AdminAppt[],
  day: number,
  ranges: Range[],
  special: SpecialRow[],
) {
  return appts.filter((a) => {
    const s = ilParts(a.start_time),
      e = ilParts(a.end_time);
    return (
      dayOfWeek(s.date) === day &&
      !special.some((x) => x.date === s.date) &&
      !ranges.some((r) => s.minutes >= r.start && e.minutes <= r.end && e.date === s.date)
    );
  });
}
export function outsideDate(appts: AdminAppt[], date: string, ranges: Range[]) {
  return appts.filter((a) => {
    const s = ilParts(a.start_time),
      e = ilParts(a.end_time);
    return (
      s.date === date &&
      !ranges.some((r) => s.minutes >= r.start && e.minutes <= r.end && e.date === s.date)
    );
  });
}
