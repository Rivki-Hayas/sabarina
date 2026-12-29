import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { failedDeliveries, syncPendingReminders, syncReminder } from "./reminders.server";

// Open to guests on purpose (a guest books without an account): the caller supplies only an appointment id,
// and the recipient, content and time all come from the stored appointment.
export const syncAppointmentReminder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => ({ result: await syncReminder(data.appointmentId) }));

/** Manager only: customer addresses are in the answer, so the caller's admin status is checked here, not just on the page. */
export const getFailedDeliveries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("is_admin");
    if (error || data !== true) throw new Error("Unauthorized");
    return failedDeliveries();
  });

/** Manager only: after the clinic details change, held reminders are written again without waiting for the daily job. */
export const resyncReminders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("is_admin");
    if (error || data !== true) throw new Error("Unauthorized");
    return syncPendingReminders();
  });
