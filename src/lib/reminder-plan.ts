const DAY = 86_400_000;
/** Raised when the reminder's design changes, so that reminders already held are rendered again. */
const DESIGN = "v3";
/** A reminder with old content (design or address) is replaced only this far ahead, so a failed send still has another daily run. */
export const REDESIGN_LEAD = 50 * 3_600_000;
export type ReminderSource = {
  id: string;
  service_id: string;
  customer_email: string | null;
  start_time: string;
  status: string;
};
/** Short stable mark of the address written into a held reminder. */
function mark(text: string): string {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193);
  return (h >>> 0).toString(16);
}

const booking = (a: ReminderSource) => `${a.id}-${Date.parse(a.start_time)}-${a.service_id}`;

/** The key of a reminder written with today's design and this address. */
export function reminderKey(a: ReminderSource, address: string): string {
  const suffix = address.trim() ? `-${mark(address.trim())}` : "";
  return `appointment-reminder-${DESIGN}-${booking(a)}${suffix}`;
}

/** The one reminder an appointment should have: 24 hours before it, only while confirmed, with an email, and still more than 24 hours away. */
export function reminderPlan(
  a: ReminderSource,
  now: number,
  address = "",
): { key: string; sendAt: number; email: string } | null {
  const start = Date.parse(a.start_time);
  const sendAt = start - DAY;
  if (a.status !== "confirmed" || !a.customer_email || !(sendAt > now)) return null;
  return {
    key: reminderKey(a, address),
    sendAt,
    email: a.customer_email,
  };
}

/** True when the held reminder is for this time and treatment, whatever design or address it carries. */
export function isSameBooking(a: ReminderSource, heldKey: string | null): boolean {
  const held = heldKey?.replace(/^appointment-reminder-(v\d+-)?/, "");
  return held === booking(a) || !!held?.startsWith(`${booking(a)}-`);
}
