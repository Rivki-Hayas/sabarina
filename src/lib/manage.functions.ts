import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cancelManaged, readManaged } from "./manage.server";
import { notifyClinic, sendCustomerUpdate, sendManualConfirmation } from "./notify.server";

const link = z.object({ id: z.string().uuid(), key: z.string().min(20).max(100) });

// Public on purpose: the signed key in the customer's personal link is the permission, checked on the server.
export const getManagedAppointment = createServerFn({ method: "POST" })
  .inputValidator((d) => link.parse(d))
  .handler(async ({ data }) => readManaged(data.id, data.key));

export const cancelManagedAppointment = createServerFn({ method: "POST" })
  .inputValidator((d) => link.parse(d))
  .handler(async ({ data }) => cancelManaged(data.id, data.key));

/** A signed-in customer cancelled from her account: tell the clinic and confirm to her. Only for her own, already cancelled appointment. */
export const reportMyCancellation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows } = await context.supabase.rpc("my_appointments");
    if (rows?.some((r) => r.id === data.appointmentId && r.status === "cancelled"))
      await Promise.allSettled([
        notifyClinic(data.appointmentId, "cancelled"),
        sendCustomerUpdate(data.appointmentId, "cancelled"),
      ]);
    return { ok: true };
  });

/** Manager only: the email that follows a change made on the diary screen. Everything in it comes from the stored appointment. */
export const emailCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ appointmentId: z.string().uuid(), kind: z.enum(["booked", "cancelled", "moved"]) })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: admin, error } = await context.supabase.rpc("is_admin");
    if (error || admin !== true) throw new Error("Unauthorized");
    const result =
      data.kind === "booked"
        ? await sendManualConfirmation(data.appointmentId)
        : await sendCustomerUpdate(data.appointmentId, data.kind);
    return { result };
  });
