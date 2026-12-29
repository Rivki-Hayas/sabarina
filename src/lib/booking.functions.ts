import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { runBooking, type BookResult } from "./booking.server";
import { siteClosedFor } from "./site-access.server";

const input = z.object({
  serviceId: z.string().uuid(),
  start: z.string().datetime(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^0[2-9][0-9]{7,8}$/),
  notes: z.string().max(1000).optional(),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)
    .optional(),
  token: z.string().max(2048).optional(),
  areaIds: z.array(z.string().uuid()).max(60).optional(),
});

/** Public on purpose: guests book without an account, except laser. The handler checks the visitor itself (Turnstile, and the session when there is one). */
export const bookAppointment = createServerFn({ method: "POST" })
  .inputValidator((d) => input.parse(d))
  .handler(async ({ data }): Promise<BookResult> => {
    const authorization = getRequestHeader("authorization");
    // Development mode closes booking itself, not only the screen.
    if (await siteClosedFor(authorization))
      return { ok: false, code: "invalid", message: "האתר בפיתוח, וקביעת תורים עדיין לא פתוחה" };
    return runBooking(data, {
      authorization,
      ip: getRequestHeader("cf-connecting-ip") ?? getRequestIP({ xForwardedFor: true }) ?? null,
    });
  });

/** The public Turnstile site key, once both keys are saved; null means the check is not switched on yet. */
export const getBookingConfig = createServerFn({ method: "GET" }).handler(async () => {
  const site = process.env["TURNSTILE_SITE_KEY"];
  return { turnstileSiteKey: site && process.env["TURNSTILE_SECRET_KEY"] ? site : null };
});
