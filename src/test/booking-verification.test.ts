import { describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "@/lib/turnstile.server";

const answer = (body: unknown, ok = true) =>
  vi.fn(
    async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 }),
  ) as unknown as typeof fetch;

describe("Human check before booking", () => {
  it("refuses a booking that carries no token once the secret key exists", async () => {
    const fetcher = answer({ success: true });
    expect(await verifyTurnstile(undefined, null, "secret", fetcher)).toBe("missing");
    expect(await verifyTurnstile("", null, "secret", fetcher)).toBe("missing");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("refuses a made-up token that Cloudflare does not accept", async () => {
    expect(
      await verifyTurnstile(
        "forged",
        "1.2.3.4",
        "secret",
        answer({ success: false, "error-codes": ["invalid-input-response"] }),
      ),
    ).toBe("rejected");
  });
  it("never treats a failed or unreachable check as passed", async () => {
    expect(await verifyTurnstile("t", null, "secret", answer({}, false))).toBe("unavailable");
    expect(
      await verifyTurnstile(
        "t",
        null,
        "secret",
        vi.fn(async () => {
          throw new Error("network");
        }) as unknown as typeof fetch,
      ),
    ).toBe("unavailable");
    expect(await verifyTurnstile("t", null, "secret", answer({ success: "true" }))).toBe(
      "rejected",
    );
  });
  it("asks Cloudflare with the secret and the visitor token, and passes only on success", async () => {
    const fetcher = answer({ success: true });
    expect(await verifyTurnstile("tok", "1.2.3.4", "secret", fetcher)).toBe("ok");
    const [url, init] = (fetcher as unknown as { mock: { calls: [string, RequestInit][] } }).mock
      .calls[0]!;
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(String(init.body)).toBe("secret=secret&response=tok&remoteip=1.2.3.4");
  });
});

// Live, read-only checks against the project's database: a visitor holding only the public key cannot book around the server.
const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined,
  key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
const rpc = (name: string, body: unknown) =>
  fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key!, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const args = {
  service_id: "00000000-0000-4000-8000-000000000001",
  start_time: "2099-01-01T08:00:00Z",
  name: "בדיקה",
  phone: "0500000000",
};

describe.skipIf(!url || !key)("Booking around the server", () => {
  it("finds no public booking function any more", async () => {
    const res = await rpc("book_appointment", args);
    expect(res.status).toBe(404);
  });
  it("is refused when calling the server-only booking function directly", async () => {
    const res = await rpc("book_appointment_verified", {
      p_service_id: args.service_id,
      p_start: args.start_time,
      p_name: args.name,
      p_phone: args.phone,
      p_notes: null,
      p_email: null,
      p_user_id: null,
    });
    expect([401, 403, 404]).toContain(res.status);
    expect(((await res.json()) as { code?: string }).code).not.toBe("22023"); // never reached the function body
  });
  it("cannot write an appointment straight into the table", async () => {
    const res = await fetch(`${url}/rest/v1/appointments`, {
      method: "POST",
      headers: { apikey: key!, "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: args.service_id,
        customer_name: args.name,
        customer_phone: args.phone,
        start_time: args.start_time,
        end_time: "2099-01-01T08:30:00Z",
      }),
    });
    expect([401, 403]).toContain(res.status);
  });
  it("has no opening hours on Shabbat or on a festival in the database itself", async () => {
    for (const target_date of ["2027-05-01", "2027-04-22", "2027-04-21"]) {
      const res = await rpc("day_windows", { target_date });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([]);
    }
  });
});

describe.skipIf(!url || !key)("Reading clinic data around the site", () => {
  it("gives a visitor no rows from the clinic details or the closed-days list directly", async () => {
    for (const table of ["clinic_details", "closed_days"]) {
      const res = await fetch(`${url}/rest/v1/${table}?select=*`, { headers: { apikey: key! } });
      expect(res.status === 200 ? await res.json() : []).toEqual([]);
      expect([200, 401, 403]).toContain(res.status);
    }
  });
});
