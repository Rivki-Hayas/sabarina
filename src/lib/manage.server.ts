import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { validManageKey } from "./manage-link.server";
import { notifyClinic, sendCustomerUpdate } from "./notify.server";
import { syncReminder } from "./reminders.server";

const DAY = 86_400_000;
export type Managed = {
  serviceId: string;
  serviceName: string;
  start: string;
  end: string;
  status: string;
  canCancel: boolean;
};

export async function readManaged(id: string, key: string): Promise<Managed | null> {
  if (!(await validManageKey(id, key))) return null;
  const { data: a, error } = await supabaseAdmin
    .from("appointments")
    .select("service_id,start_time,end_time,status")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("unavailable");
  if (!a) return null;
  const { data: svc } = await supabaseAdmin
    .from("services")
    .select("name")
    .eq("id", a.service_id)
    .maybeSingle();
  return {
    serviceId: a.service_id,
    serviceName: svc?.name ?? "טיפול",
    start: a.start_time,
    end: a.end_time,
    status: a.status,
    canCancel: a.status === "confirmed" && Date.parse(a.start_time) - Date.now() >= DAY,
  };
}

/** Same rule as cancelling from the account: up to 24 hours before. The conditions are part of the update itself. */
export async function cancelManaged(id: string, key: string): Promise<{ ok: boolean }> {
  if (!(await validManageKey(id, key))) return { ok: false };
  const { data, error } = await supabaseAdmin
    .from("appointments")
    .update({ status: "cancelled" })
    .eq("id", id)
    .eq("status", "confirmed")
    .gte("start_time", new Date(Date.now() + DAY).toISOString())
    .select("id");
  if (error || !data.length) return { ok: false };
  await Promise.allSettled([
    syncReminder(id),
    notifyClinic(id, "cancelled"),
    sendCustomerUpdate(id, "cancelled"),
  ]);
  return { ok: true };
}
