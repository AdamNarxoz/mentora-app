import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { generateStream, type Content } from "@/lib/server/gemini";
import { aiErrorResponse, chatSystem, materialParts, normLang } from "@/lib/server/ai";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface Msg {
  role: "user" | "model";
  text: string;
}

export async function POST(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  let body: { messages?: Msg[]; lang?: string; fileIds?: string[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  const lang = normLang(body.lang);
  const msgs = (body.messages || [])
    .filter((m) => m && (m.role === "user" || m.role === "model") && typeof m.text === "string" && m.text.trim())
    .slice(-20)
    .map((m) => ({ role: m.role, text: m.text.slice(0, 20_000) }));
  // Gemini requires the conversation to start with a user turn.
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return NextResponse.json({ error: "empty" }, { status: 400 });

  try {
    const fileIds = Array.isArray(body.fileIds) ? body.fileIds.filter((x) => typeof x === "string").slice(0, 5) : [];
    const { parts } = await materialParts(fileIds);
    const contents: Content[] = msgs.map((m) => ({ role: m.role, parts: [{ text: m.text }] }));
    if (parts.length) contents[contents.length - 1].parts.unshift(...parts);

    const iterator = generateStream({ system: chatSystem(lang, parts.length > 0), contents, temperature: 0.7, maxOutputTokens: 4096 }, req.signal);
    // Read the first chunk before answering so that API errors become proper JSON errors.
    const first = await iterator.next();
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          if (!first.done) controller.enqueue(encoder.encode(first.value));
          for await (const chunk of iterator) controller.enqueue(encoder.encode(chunk));
        } catch (e) {
          console.error("[chat stream]", e);
          controller.enqueue(encoder.encode("\n\n[[stream_error]]"));
        } finally {
          controller.close();
        }
      },
    });
    return new NextResponse(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
    });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
