import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { backend, isValidId } from "@/lib/server/store";
import { MAX_TEXT_CHARS } from "@/lib/server/extract";
import { aiErrorResponse, aiExtractText } from "@/lib/server/ai";
import type { FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

async function find(id: string) {
  return ((await backend().list("files")) as FileItem[]).find((f) => f.id === id);
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { id } = await params;
  const meta = isValidId(id) ? await find(id) : undefined;
  if (!meta) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ text: meta.text || "", extractStatus: meta.extractStatus });
}

/** POST: recognise text with Gemini (PDF / images) and save it. */
export async function POST(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { id } = await params;
  const meta = isValidId(id) ? await find(id) : undefined;
  if (!meta) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const buf = meta.hasBlob ? await backend().getFile(id) : null;
  if (!buf) return NextResponse.json({ error: "no_original" }, { status: 404 });
  try {
    const text = (await aiExtractText(meta.name, meta.mime, buf)).trim().slice(0, MAX_TEXT_CHARS);
    const updated: FileItem = { ...meta, text, extractStatus: text ? "ready" : "failed", updatedAt: Date.now() };
    await backend().put("files", updated);
    return NextResponse.json({ ...updated, text: "", textLength: text.length });
  } catch (e) {
    await backend().put("files", { ...meta, extractStatus: "failed", updatedAt: Date.now() } as FileItem);
    return aiErrorResponse(e);
  }
}
