// Development mode: who may see the site while it is being built. Server only.
// The switch and the list of approved addresses live in the database (docs/lovable-dev-mode.md).
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCookie, setCookie, deleteCookie } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isMissingTable } from "./laser";
import { readPass, signPass, type Pass } from "./site-pass";

const COOKIE = "sbrn_pass";
const DAY = 86400;

/** The two new tables are not in the generated types yet. */
export const accessDb = () => supabaseAdmin as unknown as SupabaseClient;

export type Mode = { ready: boolean; on: boolean; notifyEmail: string };

/** A switch that cannot be read counts as off: a database hiccup never hides a working site. */
export async function readMode(): Promise<Mode> {
  const { data, error } = await accessDb()
    .from("site_mode")
    .select("dev_mode,notify_email")
    .maybeSingle();
  if (error) {
    if (!isMissingTable(error)) console.error("site mode", error.message);
    return { ready: !isMissingTable(error), on: false, notifyEmail: "" };
  }
  return { ready: true, on: data?.dev_mode === true, notifyEmail: data?.notify_email ?? "" };
}

export async function isApprovedEmail(email: string): Promise<boolean> {
  const { data } = await accessDb()
    .from("site_access")
    .select("status")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  return data?.status === "approved";
}

async function isAdminId(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  return !!data;
}

/** A pass is only a claim: the manager list and the approved list are checked again every time. */
const stillValid = (p: Pass) =>
  p.kind === "u" ? isAdminId(p.subject) : isApprovedEmail(p.subject);

/** The signed-in account behind a token, if it may see the site: a manager, or a confirmed approved address. */
export async function passForToken(authorization: string | undefined): Promise<Pass | null> {
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (token.split(".").length !== 3) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  const user = data?.user;
  if (error || !user) return null;
  if (await isAdminId(user.id)) return { kind: "u", subject: user.id };
  if (user.email && user.email_confirmed_at && (await isApprovedEmail(user.email)))
    return { kind: "e", subject: user.email.toLowerCase() };
  return null;
}

async function cookiePass(): Promise<Pass | null> {
  const pass = await readPass(getCookie(COOKIE));
  return pass && (await stillValid(pass)) ? pass : null;
}

export async function givePass(pass: Pass): Promise<void> {
  setCookie(COOKIE, await signPass(pass, 30 * DAY), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 30 * DAY,
  });
}

/** Signing out takes a manager's pass back; a visitor's personal link stays. */
export async function dropManagerPass(): Promise<void> {
  const pass = await readPass(getCookie(COOKIE));
  if (pass?.kind === "u") deleteCookie(COOKIE, { path: "/" });
}

/** True when this request must see only the development screen. */
export async function siteClosedFor(authorization?: string): Promise<boolean> {
  if (!(await readMode()).on) return false;
  if (await cookiePass()) return false;
  return !(await passForToken(authorization));
}
