/**
 * The password reset link. The emailed link opens our own page with the one-time token in the
 * address hash, and the token is spent only when the new password is submitted, so a mail filter
 * or scanner that opens the link first cannot use it up.
 */
const SITE_HOSTS = new Set(["sabarina.app", "www.sabarina.app", "sabarina.lovable.app"]);

export const RESET_SENT =
  "שלחנו קישור לבחירת סיסמה חדשה, אם יש חשבון עם הכתובת הזו. המייל מגיע תוך כמה דקות, כדאי לבדוק גם בספאם. אם ביקשת כמה פעמים, רק הקישור שבמייל האחרון תקף.";

/** Turns the auth service's verify address into a link to our reset page. Anything else is kept as is. */
export function recoveryEmailUrl(actionUrl: string): string {
  try {
    const url = new URL(actionUrl);
    const token = url.searchParams.get("token");
    const back = new URL(url.searchParams.get("redirect_to") ?? "");
    if (
      !url.pathname.endsWith("/auth/v1/verify") ||
      url.searchParams.get("type") !== "recovery" ||
      !token ||
      back.protocol !== "https:" ||
      !SITE_HOSTS.has(back.host)
    )
      return actionUrl;
    return `${back.origin}/reset-password#${new URLSearchParams({ token_hash: token, type: "recovery" })}`;
  } catch {
    return actionUrl;
  }
}

export type RecoveryHash = { kind: "token"; token: string } | { kind: "error" } | { kind: "none" };

export function readRecoveryHash(hash: string): RecoveryHash {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.has("error") || params.has("error_code")) return { kind: "error" };
  const token = params.get("token_hash");
  return token ? { kind: "token", token } : { kind: "none" };
}

/** Head script: a recovery sign-in that lands on any other page is moved to the reset page. */
export const recoveryBootScript =
  "(function(){var l=location;if(l.pathname!=='/reset-password'&&/[#&]type=recovery(&|$)/.test(l.hash))l.replace('/reset-password'+l.hash)})()";
