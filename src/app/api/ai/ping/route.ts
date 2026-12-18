import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { generate } from "@/lib/server/gemini";
import { aiErrorResponse } from "@/lib/server/ai";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  try {
    const started = Date.now();
    const text = await generate({ contents: [{ role: "user", parts: [{ text: "Reply with the single word: OK" }] }], maxOutputTokens: 20, temperature: 0 });
    return NextResponse.json({ ok: true, reply: text.trim().slice(0, 40), ms: Date.now() - started });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
