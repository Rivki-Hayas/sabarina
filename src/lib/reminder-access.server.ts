import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { syncReminder } from "./reminders.server";

/** `asCaller` carries the caller's own rights, so the database finds only her own appointment, or any for the manager. */
export async function syncVisibleReminder(
  asCaller: SupabaseClient<Database>,
  appointmentId: string,
) {
  const { data, error } = await asCaller
    .from("appointments")
    .select("id")
    .eq("id", appointmentId)
    .maybeSingle();
  if (error || !data) throw new Error("Unauthorized");
  await syncReminder(data.id);
  return { ok: true };
}
