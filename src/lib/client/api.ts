"use client";

export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
    public detail = "",
  ) {
    super(code);
  }
}

async function parse(res: Response) {
  if (res.ok) return res.status === 204 ? null : res.json();
  let code = "unknown";
  let detail = "";
  try {
    const j = await res.json();
    code = j.error || code;
    detail = j.detail || "";
  } catch {
    if (res.status === 504 || res.status === 502) code = "timeout";
  }
  if (res.status === 401 && code === "unauthorized") {
    window.dispatchEvent(new Event("mentora:unauthorized"));
  }
  throw new ApiError(code, res.status, detail);
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init || {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers || {}) } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("network", 0);
  }
  return parse(res) as Promise<T>;
}

export function uid() {
  return (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, "").slice(0, 20);
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function todayISO(d = new Date()) {
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

export function downloadText(filename: string, text: string, mime = "text/plain") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function safeFilename(s: string) {
  return (s || "mentora").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 80);
}
