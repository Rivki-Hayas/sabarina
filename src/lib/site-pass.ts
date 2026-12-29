// A signed pass for development mode, used in the cookie and in the emailed entry link.
// Signed with a server-only secret, so it cannot be made up; it expires by itself.
export type Pass = { kind: "u" | "e"; subject: string };

const enc = new TextEncoder();
const b64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const unb64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function sign(body: string, secret: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return b64(
    new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`site-pass:${body}`))),
  );
}

function serverSecret(given?: string) {
  const secret = given ?? process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("missing_secret");
  return secret;
}

export async function signPass(
  pass: Pass,
  seconds: number,
  secret?: string,
  now = Date.now(),
): Promise<string> {
  const exp = Math.floor(now / 1000) + seconds;
  const body = `${pass.kind}.${b64(enc.encode(pass.subject))}.${exp}`;
  return `${body}.${await sign(body, serverSecret(secret))}`;
}

export async function readPass(
  value: string | undefined,
  secret?: string,
  now = Date.now(),
): Promise<Pass | null> {
  const [kind, subject, exp, sig, extra] = (value ?? "").split(".");
  if ((kind !== "u" && kind !== "e") || !subject || !exp || !sig || extra !== undefined)
    return null;
  const real = await sign(`${kind}.${subject}.${exp}`, serverSecret(secret));
  let diff = real.length ^ sig.length;
  for (let i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ (sig.charCodeAt(i) || 0);
  if (diff !== 0 || !(Number(exp) * 1000 > now)) return null;
  return { kind, subject: new TextDecoder().decode(unb64(subject)) };
}
