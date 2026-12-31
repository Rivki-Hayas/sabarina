import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncVisibleReminder } from "./reminder-access.server";
import { failedDeliveries, syncPendingReminders } from "./reminders.server";

/** Signed in only, for her own appointment or by the manager. Guest bookings and cancel links sync on the server itself. */
export const syncAppointmentReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) =>
    syncVisibleReminder(context.supabase, data.appointmentId),
  );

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
