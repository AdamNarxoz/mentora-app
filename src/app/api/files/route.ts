import { NextResponse, type NextRequest } from "next/server";
import { guard, newId } from "@/lib/server/guard";
import { backend, maxUploadBytes } from "@/lib/server/store";
import { ALLOWED_EXT, extOf, extractLocal, needsAiExtraction } from "@/lib/server/extract";
import type { FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "too_large" }, { status: 413 });
  }
  const file = form.get("file");
  const subjectRaw = String(form.get("subjectId") || "");
  const subjectId = /^[a-zA-Z0-9_-]{1,80}$/.test(subjectRaw) ? subjectRaw : null;
  if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
  const name = (file.name || "file").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 160);
  if (!ALLOWED_EXT.includes(extOf(name))) return NextResponse.json({ error: "bad_type" }, { status: 415 });
  if (file.size > maxUploadBytes()) return NextResponse.json({ error: "too_large", max: maxUploadBytes() }, { status: 413 });
  if (file.size === 0) return NextResponse.json({ error: "empty_file" }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const mime = file.type || "application/octet-stream";
  let text = "";
  let extractStatus: FileItem["extractStatus"] = "none";
  try {
    const local = await extractLocal(name, mime, buf);
    if (local !== null) {
      text = local;
      extractStatus = local ? "ready" : "failed";
    } else if (needsAiExtraction(name, mime)) {
      extractStatus = "pending";
    }
  } catch (e) {
    console.error("[extract]", e);
    extractStatus = needsAiExtraction(name, mime) ? "pending" : "failed";
  }

  const id = newId();
  await backend().putFile(id, buf);
  const now = Date.now();
  const item: FileItem = { id, subjectId, name, mime, size: file.size, text, extractStatus, hasBlob: true, createdAt: now, updatedAt: now };
  await backend().put("files", item);
  return NextResponse.json({ ...item, text: "", textLength: text.length });
}
