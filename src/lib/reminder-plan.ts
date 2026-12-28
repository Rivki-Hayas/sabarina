const DAY = 86_400_000;
/** Raised when the reminder's design changes, so that reminders already held are rendered again. */
const DESIGN = "v2";
/** An old-design reminder is replaced only this far ahead, so a failed send still has another daily run. */
export const REDESIGN_LEAD = 50 * 3_600_000;
export type ReminderSource = {
  id: string;
  service_id: string;
  customer_email: string | null;
  start_time: string;
  status: string;
};
/** The one reminder an appointment should have: 24 hours before it, only while confirmed, with an email, and still more than 24 hours away. */
export function reminderPlan(
  a: ReminderSource,
  now: number,
): { key: string; sendAt: number; email: string } | null {
  const start = Date.parse(a.start_time);
  const sendAt = start - DAY;
  if (a.status !== "confirmed" || !a.customer_email || !(sendAt > now)) return null;
  return {
    key: `appointment-reminder-${DESIGN}-${a.id}-${start}-${a.service_id}`,
    sendAt,
    email: a.customer_email,
  };
}

/** True when the held reminder is for exactly this appointment and only its design is old. */
export function isOldDesign(a: ReminderSource, heldKey: string | null): boolean {
  return heldKey === `appointment-reminder-${a.id}-${Date.parse(a.start_time)}-${a.service_id}`;
}
