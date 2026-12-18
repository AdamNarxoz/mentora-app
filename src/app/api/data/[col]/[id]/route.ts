import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { backend, isValidId } from "@/lib/server/store";
import { isCollection, type BaseItem, type FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ col: string; id: string }> };

export async function PUT(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { col, id } = await params;
  if (!isCollection(col) || !isValidId(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  let item: BaseItem;
  try {
    item = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  if (!item || typeof item !== "object") return NextResponse.json({ error: "bad_item" }, { status: 400 });
  const now = Date.now();
  let next: BaseItem = { ...item, id, createdAt: Number(item.createdAt) || now, updatedAt: now };
  if (col === "files") {
    // Clients never send file texts or blob flags: keep the server copy.
    const existing = ((await backend().list("files")) as FileItem[]).find((f) => f.id === id);
    if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const incoming = item as Partial<FileItem> & { textLength?: number };
    delete incoming.textLength;
    next = {
      ...existing,
      ...incoming,
      id,
      text: typeof incoming.text === "string" && incoming.text.length ? incoming.text : existing.text,
      hasBlob: existing.hasBlob,
      updatedAt: now,
    } as FileItem;
  }
  await backend().put(col, next);
  return NextResponse.json(next);
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { col, id } = await params;
  if (!isCollection(col) || !isValidId(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  await backend().remove(col, id);
  if (col === "files") await backend().removeFile(id).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
