// Emails that follow a booking or a cancellation. A failure here never fails the action itself.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendTemplateEmail } from "@/lib/email-templates/send-email";
import { clinicConfig } from "./clinic-config";
import { manageUrl } from "./manage-url";
import { fmtDate, fmtTime } from "./time";

export type NoticeKind = "booked" | "cancelled";

async function load(appointmentId: string) {
  const { data: a } = await supabaseAdmin
    .from("appointments")
    .select("id,service_id,customer_name,customer_phone,customer_email,start_time,status")
    .eq("id", appointmentId)
    .maybeSingle();
  if (!a) return null;
  const [{ data: svc }, { data: clinic }] = await Promise.all([
    supabaseAdmin.from("services").select("name").eq("id", a.service_id).maybeSingle(),
    supabaseAdmin.from("clinic_details").select("address,email").maybeSingle(),
  ]);
  return {
    a,
    details: {
      serviceName: svc?.name ?? "",
      dateText: fmtDate(a.start_time),
      timeText: fmtTime(a.start_time),
    },
    clinic,
  };
}

/** Tells the clinic, once an email address is filled in on the clinic details screen. */
export async function notifyClinic(appointmentId: string, kind: NoticeKind): Promise<void> {
  try {
    const found = await load(appointmentId);
    if (!found?.clinic?.email) return;
    await sendTemplateEmail("clinic-notice", found.clinic.email, {
      templateData: {
        ...found.details,
        kind,
        customerName: found.a.customer_name,
        customerPhone: found.a.customer_phone,
      },
      idempotencyKey: `clinic-${kind}-${appointmentId}`,
      essential: true,
    });
  } catch (e) {
    console.error("clinic notice failed", appointmentId, e instanceof Error ? e.message : e);
  }
}

/** The customer's confirmation, with her personal link. True when it was handed over for sending. */
export async function sendConfirmation(appointmentId: string, key: string): Promise<boolean> {
  try {
    const found = await load(appointmentId);
    if (!found?.a.customer_email) return false;
    const res = await sendTemplateEmail("booking-confirmation", found.a.customer_email, {
      templateData: {
        ...found.details,
        phone: clinicConfig.phone,
        manageUrl: manageUrl(appointmentId, key),
        ...(found.clinic?.address ? { address: found.clinic.address } : {}),
      },
      idempotencyKey: `booking-confirmation-${appointmentId}`,
      essential: true,
    });
    return res.sent;
  } catch (e) {
    console.error("confirmation failed", appointmentId, e instanceof Error ? e.message : e);
    return false;
  }
}
