// Works in both the Edge (middleware) and Node.js runtimes.
export const SESSION_COOKIE = "mentora_session";

export function getPassword(): string {
  return (process.env.LOCAL_ACCESS_PASSWORD || "").trim();
}

export function authDisabled(): boolean {
  // Without a password, access stays open only in local development.
  return !getPassword() && process.env.NODE_ENV !== "production";
}

export async function sessionToken(password: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("mentora-session-v3"));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function isAuthorizedCookie(cookie: string | undefined): Promise<boolean> {
  if (authDisabled()) return true;
  const pw = getPassword();
  if (!pw || !cookie) return false;
  return safeEqual(cookie, await sessionToken(pw));
}
