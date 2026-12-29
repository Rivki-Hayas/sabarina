import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { sendAccessLink, sendAccessRequest } from "./access-mail.server";
import {
  accessDb,
  dropManagerPass,
  givePass,
  passForToken,
  readMode,
  siteClosedFor,
} from "./site-access.server";
import { verifyTurnstile } from "./turnstile.server";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);

/** Public: is this visitor held at the development screen? Never fails the page. */
export const getSiteClosed = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await siteClosedFor();
  } catch (e) {
    console.error(e);
    return false;
  }
});

/** After sign-in: a manager or an approved address gets the pass cookie. */
export const unlockSite = createServerFn({ method: "POST" }).handler(async () => {
  const pass = await passForToken(getRequestHeader("authorization"));
  if (pass) await givePass(pass);
  return { open: !!pass };
});

export const leaveSite = createServerFn({ method: "POST" }).handler(async () => {
  await dropManagerPass();
  return { ok: true };
});

export type RequestResult = "ok" | "captcha" | "busy";

// A public form that sends email, so it is limited: one email per address per hour,
// a ceiling of emails per hour overall, and a ceiling on waiting requests.
const HOUR = 3_600_000;
const PER_HOUR = 8;
const MAX_WAITING = 200;

/**
 * Public on purpose. The answer is the same for a new, a waiting and an approved address,
 * so it does not reveal who is on the list. An approved address gets its entry link again.
 */
export const requestAccess = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        email,
        name: z.string().trim().max(60),
        token: z.string().max(2048).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<RequestResult> => {
    const human = await verifyTurnstile(
      data.token,
      getRequestHeader("cf-connecting-ip") ?? getRequestIP({ xForwardedFor: true }) ?? null,
      process.env["TURNSTILE_SECRET_KEY"],
    );
    if (human === "unavailable") return "busy";
    if (human === "missing" || human === "rejected") return "captcha";
    const mode = await readMode();
    if (!mode.on) return "ok";
    const db = accessDb();
    const since = new Date(Date.now() - HOUR).toISOString();
    const found = await db
      .from("site_access")
      .select("status,notified_at")
      .eq("email", data.email)
      .maybeSingle();
    if (found.error) return "busy";
    const row = found.data as { status: string; notified_at: string | null } | null;
    if (row?.notified_at && row.notified_at > since) return "ok";
    if (!row) {
      const waiting = await db
        .from("site_access")
        .select("email", { count: "exact", head: true })
        .eq("status", "pending");
      if (waiting.error || (waiting.count ?? 0) >= MAX_WAITING) return "busy";
      const added = await db
        .from("site_access")
        .insert({ email: data.email, name: data.name.replace(/\s+/g, " ") });
      if (added.error && added.error.code !== "23505") return "busy";
    }
    const sent = await db
      .from("site_access")
      .select("email", { count: "exact", head: true })
      .gt("notified_at", since);
    // Over the ceiling the request is still saved, and waits on the management screen.
    if (sent.error || (sent.count ?? 0) >= PER_HOUR) return "ok";
    try {
      if (row?.status === "approved") await sendAccessLink(data.email);
      else if (mode.notifyEmail) await sendAccessRequest(mode.notifyEmail, data.name, data.email);
      await db
        .from("site_access")
        .update({ notified_at: new Date().toISOString() })
        .eq("email", data.email);
    } catch (e) {
      console.error("access mail failed", e instanceof Error ? e.message : e);
      return "busy";
    }
    return "ok";
  });

async function managerOnly(context: {
  supabase: { rpc: (fn: "is_admin") => PromiseLike<{ data: unknown; error: unknown }> };
}) {
  const { data, error } = await context.supabase.rpc("is_admin");
  if (error || data !== true) throw new Error("Unauthorized");
}

export type AccessRow = {
  email: string;
  name: string;
  status: "pending" | "approved";
  created_at: string;
};

export const getAccessAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await managerOnly(context);
    const mode = await readMode();
    if (!mode.ready) return { ready: false, on: false, notifyEmail: "", rows: [] as AccessRow[] };
    const { data, error } = await accessDb()
      .from("site_access")
      .select("email,name,status,created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error("access_unavailable");
    return { ...mode, rows: data as AccessRow[] };
  });

export const setDevMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await managerOnly(context);
    const { error } = await accessDb()
      .from("site_mode")
      .update({ dev_mode: data.on, updated_at: new Date().toISOString() })
      .eq("id", true);
    if (error) throw new Error("save_failed");
    // The manager's own browser stays in, also on a fresh page load.
    const pass = await passForToken(getRequestHeader("authorization"));
    if (pass) await givePass(pass);
    return { ok: true };
  });

/** Approves an address (new or waiting) and emails its entry link. */
export const approveAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email }).parse(d))
  .handler(async ({ data, context }) => {
    await managerOnly(context);
    const { error } = await accessDb()
      .from("site_access")
      .upsert({ email: data.email, status: "approved" }, { onConflict: "email" });
    if (error) throw new Error("save_failed");
    try {
      await sendAccessLink(data.email);
      return { emailed: true };
    } catch (e) {
      console.error("access link failed", e instanceof Error ? e.message : e);
      return { emailed: false };
    }
  });

export const removeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email }).parse(d))
  .handler(async ({ data, context }) => {
    await managerOnly(context);
    const { error } = await accessDb().from("site_access").delete().eq("email", data.email);
    if (error) throw new Error("save_failed");
    return { ok: true };
  });
