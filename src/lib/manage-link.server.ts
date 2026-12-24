// The personal link that lets a customer (also a guest) see and cancel one appointment.
// It is a signature of the appointment id with a server-only secret, so nothing extra is stored and it cannot be guessed.
const enc = new TextEncoder();

export async function manageKey(
  appointmentId: string,
  secret = process.env["SUPABASE_SERVICE_ROLE_KEY"],
): Promise<string> {
  if (!secret) throw new Error("missing_secret");
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, enc.encode(`manage-appointment:${appointmentId}`)),
  );
  return btoa(String.fromCharCode(...sig))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function validManageKey(
  appointmentId: string,
  given: string,
  secret?: string,
): Promise<boolean> {
  const real = await manageKey(appointmentId, secret);
  let diff = real.length ^ given.length;
  for (let i = 0; i < real.length; i++) diff |= real.charCodeAt(i) ^ (given.charCodeAt(i) || 0);
  return diff === 0;
}
