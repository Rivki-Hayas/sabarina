const DAY = 86_400_000;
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
    key: `appointment-reminder-${a.id}-${start}-${a.service_id}`,
    sendAt,
    email: a.customer_email,
  };
}
