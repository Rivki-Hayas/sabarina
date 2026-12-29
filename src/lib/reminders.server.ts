import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { cancelTemplateEmail, sendTemplateEmail } from "@/lib/email-templates/send-email";
import { listEmailLogs } from "@lovable.dev/email-js";
import { clinicConfig } from "./clinic-config";
import { isSameBooking, REDESIGN_LEAD, reminderPlan } from "./reminder-plan";
import { fmtDate, fmtTime } from "./time";

const DAY = 86_400_000;
/** Lovable holds an email for at most 30 days; later reminders are picked up by the daily job. */
export const HOLD_LIMIT = 29 * DAY;

/** The address as the clinic details screen has it now; null when it could not be read. */
async function clinicAddress(): Promise<string | null> {
  const { data, error } = await supabaseAdmin
    .from("clinic_details")
    .select("address")
    .maybeSingle();
  if (error) {
    console.error(error);
    return null;
  }
  return data?.address?.trim() ?? "";
}

/**
 * Brings the held reminder of one appointment in line with the appointment as stored:
 * confirmed + has an email + more than 24 hours away => one email held for 24 hours before it.
 * The address is written into the held email, so a new address replaces it like a new design does.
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
  const address = await clinicAddress();
  const plan = reminderPlan(a, Date.now(), address ?? "");
  // Without the address the held one cannot be judged, so it stays.
  if (address === null && plan && isSameBooking(a, a.reminder_key)) return "scheduled";
  const wanted = plan?.key ?? null;
  if (a.reminder_key === wanted) return wanted ? "scheduled" : "none";
  const redesign = !!plan && isSameBooking(a, a.reminder_key);
  if (redesign && Date.parse(a.start_time) <= Date.now() + REDESIGN_LEAD) return "scheduled";
  try {
    if (a.reminder_key) {
      const { cancelled } = await cancelTemplateEmail(a.reminder_key);
      // Nothing was taken back (it already left, or is leaving): a second one would be a duplicate.
      if (redesign && !cancelled) return "scheduled";
      await supabaseAdmin.from("appointments").update({ reminder_key: null }).eq("id", a.id);
    }
    if (!plan) return "none";
    if (plan.sendAt > Date.now() + HOLD_LIMIT) return "later";
    const { data: svc } = await supabaseAdmin
      .from("services")
      .select("name")
      .eq("id", a.service_id)
      .maybeSingle();
    if (address === null) throw new Error("clinic address unavailable");
    await sendTemplateEmail("appointment-reminder", plan.email, {
      templateData: {
        serviceName: svc?.name ?? "",
        dateText: fmtDate(a.start_time),
        timeText: fmtTime(a.start_time),
        phone: clinicConfig.phone,
        ...(address ? { address } : {}),
      },
      idempotencyKey: plan.key,
      sendAt: new Date(plan.sendAt),
    });
    // A suppressed recipient is recorded too, so the daily job does not keep retrying her.
    const upd = await supabaseAdmin
      .from("appointments")
      .update({ reminder_key: plan.key })
      .eq("id", a.id)
      .eq("status", "confirmed")
      .eq("start_time", a.start_time)
      .eq("service_id", a.service_id)
      .select("id");
    if (upd.error) {
      console.error(upd.error);
      return "failed";
    }
    // Cancelled or moved while we were sending: take this one back.
    if (!upd.data.length) {
      await cancelTemplateEmail(plan.key);
      return "none";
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

/**
 * Appointments whose held reminder is not what it should be: missing (too far ahead when booked, added by
 * the manager, a failed attempt), in the old design or with an old address, or left over after a cancel or move that did not go through.
 */
export async function syncPendingReminders() {
  const now = Date.now();
  const { data, error } = await supabaseAdmin
    .from("appointments")
    .select("id,service_id,customer_email,start_time,status,reminder_key")
    .gt("start_time", new Date(now + DAY).toISOString())
    .order("start_time")
    .limit(1000);
  if (error) throw error;
  const address = await clinicAddress();
  if (address === null) throw new Error("clinic address unavailable");
  const due = data.filter((a) => {
    const plan = reminderPlan(a, now, address);
    if (a.reminder_key === (plan?.key ?? null)) return false;
    if (!a.reminder_key) return !!plan && plan.sendAt <= now + HOLD_LIMIT;
    return (
      !plan || !isSameBooking(a, a.reminder_key) || Date.parse(a.start_time) > now + REDESIGN_LEAD
    );
  });
  let scheduled = 0,
    failed = 0;
  for (const row of due) {
    const r = await syncReminder(row.id);
    if (r === "scheduled") scheduled++;
    else if (r === "failed") failed++;
  }
  return { checked: due.length, scheduled, failed };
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
