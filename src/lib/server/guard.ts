import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCookie, SESSION_COOKIE } from "./auth";

/** Returns a 401 response when the request has no valid session, otherwise null. */
export async function guard(req: NextRequest): Promise<NextResponse | null> {
  const ok = await isAuthorizedCookie(req.cookies.get(SESSION_COOKIE)?.value);
  return ok ? null : NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 20);
}
