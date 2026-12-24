// Cloudflare Turnstile check, on the server only. The browser's word is never trusted: the token is sent to Cloudflare with the secret key.
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export type TurnstileResult = "ok" | "not_configured" | "missing" | "rejected" | "unavailable";

/**
 * 'not_configured' only when the clinic has not added its Turnstile keys yet; from the moment the secret exists,
 * a booking without a token that Cloudflare accepts is refused.
 */
export async function verifyTurnstile(
  token: string | undefined,
  ip: string | null,
  secret: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<TurnstileResult> {
  if (!secret) return "not_configured";
  if (!token || token.length > 2048) return "missing";
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip) body.set("remoteip", ip);
    const res = await fetcher(VERIFY_URL, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return "unavailable";
    const json = (await res.json()) as { success?: boolean };
    return json.success === true ? "ok" : "rejected";
  } catch {
    return "unavailable";
  }
}
