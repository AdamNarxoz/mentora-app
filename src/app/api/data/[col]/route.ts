import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { backend } from "@/lib/server/store";
import { isCollection, type FileItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: Promise<{ col: string }> }) {
  const denied = await guard(req);
  if (denied) return denied;
  const { col } = await params;
  if (!isCollection(col)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const items = await backend().list(col);
  if (col === "files") return NextResponse.json((items as FileItem[]).map((f) => ({ ...f, text: "", textLength: f.text?.length ?? 0 })));
  return NextResponse.json(items);
}
