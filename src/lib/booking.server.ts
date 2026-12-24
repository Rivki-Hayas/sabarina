import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { manageKey } from "./manage-link.server";
import { notifyClinic, sendConfirmation } from "./notify.server";
import { syncReminder } from "./reminders.server";
import { verifyTurnstile } from "./turnstile.server";

export type BookInput = {
  serviceId: string;
  start: string;
  name: string;
  phone: string;
  notes?: string | undefined;
  email?: string | undefined;
  token?: string | undefined;
};
export type BookResult =
  | {
      ok: true;
      appointment: {
        id: string;
        name: string;
        start: string;
        end: string;
        price: number;
        manageKey: string;
        emailed: boolean;
      };
    }
  | {
      ok: false;
      code: "taken" | "invalid" | "captcha" | "session" | "busy" | "failed";
      message?: string;
    };

/** The signed-in customer behind the request, or null for a guest. A token that does not verify is refused, never treated as a guest. */
async function callerId(authorization: string | undefined): Promise<string | null | "invalid"> {
  if (!authorization) return null;
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (token.split(".").length !== 3) return "invalid";
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error || !data.user ? "invalid" : data.user.id;
}

/**
 * The only way a visitor books: human check first, then the database function that holds every booking rule
 * (opening hours, closed days, overlap, three future appointments per phone). That function accepts calls from the server alone.
 */
export async function runBooking(
  input: BookInput,
  req: { authorization: string | undefined; ip: string | null },
): Promise<BookResult> {
  const human = await verifyTurnstile(input.token, req.ip, process.env["TURNSTILE_SECRET_KEY"]);
  if (human === "unavailable") return { ok: false, code: "busy" };
  if (human === "missing" || human === "rejected") return { ok: false, code: "captcha" };
  const userId = await callerId(req.authorization);
  if (userId === "invalid") return { ok: false, code: "session" };
  const { data, error } = await supabaseAdmin.rpc("book_appointment_verified", {
    p_service_id: input.serviceId,
    p_start: input.start,
    p_name: input.name,
    p_phone: input.phone,
    p_notes: (input.notes || null) as string,
    p_email: (input.email || null) as string,
    p_user_id: userId as string,
  });
  if (error) {
    if (error.code === "23P01") return { ok: false, code: "taken" };
    if (error.code === "22023") return { ok: false, code: "invalid", message: error.message };
    console.error("booking failed", error.code, error.message);
    return { ok: false, code: "failed" };
  }
  const row = data[0];
  if (!row) return { ok: false, code: "failed" };
  const key = await manageKey(row.id);
  const [, emailed] = await Promise.all([
    input.email ? syncReminder(row.id).catch(() => undefined) : undefined, // the daily job retries
    input.email ? sendConfirmation(row.id, key) : false,
    notifyClinic(row.id, "booked"),
  ]);
  return {
    ok: true,
    appointment: {
      id: row.id,
      name: row.service_name,
      start: row.appointment_start,
      end: row.appointment_end,
      price: row.price,
      manageKey: key,
      emailed,
    },
  };
}
