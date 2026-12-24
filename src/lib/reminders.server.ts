import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cancelTemplateEmail, sendTemplateEmail } from "@/lib/email-templates/send-email";
import { listEmailLogs } from "@lovable.dev/email-js";
import { clinicConfig } from "./clinic-config";
import { reminderPlan } from "./reminder-plan";
import { fmtDate, fmtTime } from "./time";

const DAY = 86_400_000;
/** Lovable holds an email for at most 30 days; later reminders are picked up by the daily job. */
export const HOLD_LIMIT = 29 * DAY;

/**
 * Brings the held reminder of one appointment in line with the appointment as stored:
 * confirmed + has an email + more than 24 hours away => one email held for 24 hours before it.
 * Reads everything from the database, so calling it with any id is harmless and repeatable.
 */
export async function syncReminder(
  appointmentId: string,
): Promise<"scheduled" | "none" | "later" | "failed"> {
  const { data: a, error } = await supabaseAdmin
    .from("appointments")
    .select("id,service_id,customer_email,start_time,status,reminder_key")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error) {
    console.error(error);
    return "failed";
  }
  if (!a) return "none";
  const plan = reminderPlan(a, Date.now());
  const wanted = plan?.key ?? null;
  if (a.reminder_key === wanted) return wanted ? "scheduled" : "none";
  try {
    if (a.reminder_key) {
      await cancelTemplateEmail(a.reminder_key);
      await supabaseAdmin.from("appointments").update({ reminder_key: null }).eq("id", a.id);
    }
    if (!plan) return "none";
    if (plan.sendAt > Date.now() + HOLD_LIMIT) return "later";
    const { data: svc } = await supabaseAdmin
      .from("services")
      .select("name")
      .eq("id", a.service_id)
      .maybeSingle();
    const { data: clinic } = await supabaseAdmin
      .from("clinic_details")
      .select("address")
      .maybeSingle();
    await sendTemplateEmail("appointment-reminder", plan.email, {
      templateData: {
        serviceName: svc?.name ?? "",
        dateText: fmtDate(a.start_time),
        timeText: fmtTime(a.start_time),
        phone: clinicConfig.phone,
        ...(clinic?.address ? { address: clinic.address } : {}),
      },
      idempotencyKey: plan.key,
      sendAt: new Date(plan.sendAt),
    });
    // A suppressed recipient is recorded too, so the daily job does not keep retrying her.
    const upd = await supabaseAdmin
      .from("appointments")
      .update({ reminder_key: plan.key })
      .eq("id", a.id);
    if (upd.error) {
      console.error(upd.error);
      return "failed";
    }
    return "scheduled";
  } catch (e) {
    console.error("reminder sync failed", a.id, e instanceof Error ? e.message : e);
    // Kept for the manager's reminders screen; the daily job tries again.
    const reason = String(
      (e as { code?: unknown }).code ?? (e instanceof Error ? e.message : "unknown"),
    ).slice(0, 200);
    await supabaseAdmin.from("reminder_failures").insert({ appointment_id: a.id, reason });
    return "failed";
  }
}

/** Appointments that should have a held reminder and do not (too far ahead when booked, added by the manager, or a failed attempt). */
export async function syncPendingReminders() {
  const now = Date.now();
  const { data, error } = await supabaseAdmin
    .from("appointments")
    .select("id")
    .eq("status", "confirmed")
    .not("customer_email", "is", null)
    .is("reminder_key", null)
    .gt("start_time", new Date(now + DAY).toISOString())
    .lt("start_time", new Date(now + DAY + HOLD_LIMIT).toISOString())
    .order("start_time")
    .limit(200);
  if (error) throw error;
  let scheduled = 0,
    failed = 0;
  for (const row of data) {
    const r = await syncReminder(row.id);
    if (r === "scheduled") scheduled++;
    else if (r === "failed") failed++;
  }
  return { checked: data.length, scheduled, failed };
}

/** The daily job: runs the catch-up and writes down that it ran, so the manager can see it is alive. */
export async function runReminderJob() {
  try {
    const result = await syncPendingReminders();
    await supabaseAdmin.from("reminder_runs").insert(result);
    return result;
  } catch (e) {
    await supabaseAdmin
      .from("reminder_runs")
      .insert({ error: (e instanceof Error ? e.message : "unknown").slice(0, 300) });
    throw e;
  }
}

const FAILED_EVENTS = new Set(["rejected", "bounced", "complained", "suppressed"]);
/** Emails of the last 30 days that did not reach the customer, from Lovable's delivery log. */
export async function failedDeliveries(): Promise<{
  available: boolean;
  items: { at: string; recipient: string; event: string; detail: string }[];
}> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return { available: false, items: [] };
  try {
    const res = await listEmailLogs(
      { since: new Date(Date.now() - 30 * DAY).toISOString(), limit: 200 },
      { apiKey },
    );
    return {
      available: true,
      items: res.data
        .filter((e) => FAILED_EVENTS.has(e.event_type))
        .map((e) => ({
          at: e.timestamp,
          recipient: e.recipient,
          event: e.event_type,
          detail: e.status ?? "",
        })),
    };
  } catch (e) {
    console.error("email log read failed", e instanceof Error ? e.message : e);
    return { available: false, items: [] };
  }
}
