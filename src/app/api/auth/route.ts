import { NextResponse, type NextRequest } from "next/server";
import { authDisabled, getPassword, isAuthorizedCookie, safeEqual, sessionToken, SESSION_COOKIE } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authorized = await isAuthorizedCookie(req.cookies.get(SESSION_COOKIE)?.value);
  return NextResponse.json({ authorized, passwordConfigured: Boolean(getPassword()) || authDisabled() });
}

export async function POST(req: NextRequest) {
  const pw = getPassword();
  if (!pw) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  let password = "";
  try {
    password = String((await req.json())?.password ?? "").trim();
  } catch {
    /* ignore */
  }
  // Small delay against brute force.
  await new Promise((r) => setTimeout(r, 400));
  if (!password || !safeEqual(password, pw)) return NextResponse.json({ error: "wrong_password" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await sessionToken(pw), {
    httpOnly: true,
    sameSite: "lax",
    secure: req.nextUrl.protocol === "https:",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
