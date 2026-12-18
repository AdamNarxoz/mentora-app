"use client";

import { ApiError } from "./api";
import type { ChatMessage, Lang } from "@/lib/types";

/** Streams an assistant reply. Calls onChunk with the accumulated text. */
export async function streamChat(
  messages: Pick<ChatMessage, "role" | "text">[],
  lang: Lang,
  fileIds: string[],
  onChunk: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: messages.map((m) => ({ role: m.role, text: m.text })), lang, fileIds }),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("network", 0);
  }
  if (!res.ok) {
    let code = res.status === 504 || res.status === 502 ? "timeout" : "unknown";
    try {
      code = (await res.json()).error || code;
    } catch {}
    if (res.status === 401 && code === "unauthorized") window.dispatchEvent(new Event("mentora:unauthorized"));
    throw new ApiError(code, res.status);
  }
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    full += decoder.decode(value, { stream: true });
    onChunk(full.replace("\n\n[[stream_error]]", ""));
  }
  if (full.includes("[[stream_error]]")) {
    const clean = full.replace("\n\n[[stream_error]]", "");
    if (!clean.trim()) throw new ApiError("empty", 502);
    return clean;
  }
  return full;
}
