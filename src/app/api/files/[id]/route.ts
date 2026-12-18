import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { backend, isValidId } from "@/lib/server/store";
import type { FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const meta = ((await backend().list("files")) as FileItem[]).find((f) => f.id === id);
  const buf = meta?.hasBlob ? await backend().getFile(id) : null;
  if (!meta || !buf) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const inline = req.nextUrl.searchParams.get("inline") === "1";
  const ascii = meta.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": meta.mime || "application/octet-stream",
      "Content-Length": String(buf.length),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const denied = await guard(req);
  if (denied) return denied;
  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  await backend().remove("files", id);
  await backend().removeFile(id).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
