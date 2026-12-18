import { NextResponse, type NextRequest } from "next/server";
import { guard } from "@/lib/server/guard";
import { apiKey, modelName } from "@/lib/server/gemini";
import { maxUploadBytes, storageKind } from "@/lib/server/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  return NextResponse.json({
    aiConfigured: Boolean(apiKey()),
    model: modelName(),
    storage: storageKind(),
    maxUploadBytes: maxUploadBytes(),
  });
}
