import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { backend } from "@/lib/server/store";
import { COLLECTIONS, isCollection, type BaseItem, type FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";

/** GET: all collections (file texts are stripped to keep the payload small). ?full=1 includes texts (backup). */
export async function GET(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  const full = req.nextUrl.searchParams.get("full") === "1";
  const out: Record<string, BaseItem[]> = {};
  try {
  await Promise.all(
    COLLECTIONS.map(async (c) => {
      const items = await backend().list(c);
      out[c] =
        c === "files" && !full
          ? (items as FileItem[]).map((f) => ({ ...f, text: "", textLength: f.text?.length ?? 0 }) as FileItem)
          : items;
    }),
  );
  } catch (e) {
    console.error("[mentora] storage read failed", e);
    return NextResponse.json({ error: "storage", message: String((e as Error)?.message || e) }, { status: 500 });
  }
  return NextResponse.json(out);
}

/** POST: import a backup ({collection: items[]}). Existing items with the same id are replaced. */
export async function POST(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  let data: Record<string, unknown>;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  let count = 0;
  for (const [col, items] of Object.entries(data || {})) {
    if (!isCollection(col) || !Array.isArray(items)) continue;
    for (const item of items as BaseItem[]) {
      if (!item || typeof item.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id)) continue;
      const clean = { ...item, updatedAt: Number(item.updatedAt) || Date.now(), createdAt: Number(item.createdAt) || Date.now() };
      if (col === "files") (clean as FileItem).hasBlob = false; // originals are not part of the backup
      await backend().put(col, clean);
      count++;
    }
  }
  return NextResponse.json({ ok: true, count });
}
