import { NextResponse } from "next/server";
import { backend, storageKind } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** Public health check: reports whether the storage backend can be read (no data is returned). */
export async function GET() {
  const storage = storageKind();
  try {
    await backend().list("subjects");
    return NextResponse.json({ ok: true, storage, time: Date.now() });
  } catch (e) {
    const err = e as Error;
    return NextResponse.json(
      { ok: false, storage, error: `${err?.name || "Error"}: ${String(err?.message || e).slice(0, 300)}` },
      { status: 500 },
    );
  }
}
