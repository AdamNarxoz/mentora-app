import "server-only";

const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const FALLBACK_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];

export type GeminiErrorCode = "no_key" | "invalid_key" | "quota" | "blocked" | "empty" | "network" | "unknown";

export class GeminiError extends Error {
  constructor(
    public code: GeminiErrorCode,
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}

export interface InlinePart {
  mimeType: string;
  data: string; // base64
}

export type Part = { text: string } | { inlineData: InlinePart };

export interface Content {
  role: "user" | "model";
  parts: Part[];
}

export interface GenerateOptions {
  system?: string;
  contents: Content[];
  json?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

export function apiKey(): string {
  // Trim spaces/newlines: a trailing space copied with the key breaks authentication.
  return (process.env.AI_API_KEY || process.env.GEMINI_API_KEY || "").trim();
}

export function modelName(): string {
  return (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();
}

function body(opts: GenerateOptions) {
  return {
    ...(opts.system ? { systemInstruction: { parts: [{ text: opts.system }] } } : {}),
    contents: opts.contents,
    generationConfig: {
      temperature: opts.temperature ?? 0.6,
      maxOutputTokens: opts.maxOutputTokens ?? 4096,
      ...(opts.json ? { responseMimeType: "application/json" } : {}),
    },
  };
}

async function toError(res: Response): Promise<GeminiError> {
  let msg = "";
  try {
    const j = await res.json();
    msg = j?.error?.message || "";
  } catch {
    /* ignore */
  }
  if (res.status === 429) return new GeminiError("quota", msg || "Quota exceeded", 429);
  if (res.status === 400 && /api key/i.test(msg)) return new GeminiError("invalid_key", msg, 401);
  if (res.status === 401 || res.status === 403) return new GeminiError("invalid_key", msg, 401);
  return new GeminiError("unknown", msg || `HTTP ${res.status}`, res.status === 404 ? 404 : 502);
}

type Candidate = {
  content?: { parts?: { text?: string; thought?: boolean }[] };
  finishReason?: string;
};

function extractText(json: { candidates?: Candidate[]; promptFeedback?: { blockReason?: string } }): string {
  if (json.promptFeedback?.blockReason) throw new GeminiError("blocked", json.promptFeedback.blockReason, 400);
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  // Gemini 3 models may return thought parts / thoughtSignature: keep only visible text.
  return parts
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("");
}

async function post(model: string, method: string, opts: GenerateOptions, signal?: AbortSignal) {
  const key = apiKey();
  if (!key) throw new GeminiError("no_key", "AI_API_KEY is not set", 503);
  const qs = method === "streamGenerateContent" ? "?alt=sse" : "";
  try {
    return await fetch(`${API_BASE}/${encodeURIComponent(model)}:${method}${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body(opts)),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new GeminiError("network", (e as Error).message, 502);
  }
}

/** Calls the configured model; on "model not found" it retries with fallback models. */
async function postWithFallback(method: string, opts: GenerateOptions, signal?: AbortSignal) {
  const models = [modelName(), ...FALLBACK_MODELS.filter((m) => m !== modelName())];
  let lastErr: GeminiError | null = null;
  for (const m of models) {
    const res = await post(m, method, opts, signal);
    if (res.ok) return res;
    const err = await toError(res);
    if (err.status !== 404) throw err;
    lastErr = err;
  }
  throw lastErr ?? new GeminiError("unknown", "No model available");
}

export async function generate(opts: GenerateOptions): Promise<string> {
  const res = await postWithFallback("generateContent", opts);
  const text = extractText(await res.json());
  if (!text.trim()) throw new GeminiError("empty", "Empty model response", 502);
  return text;
}

export async function generateJSON<T>(opts: GenerateOptions): Promise<T> {
  const text = await generate({ ...opts, json: true });
  return parseJSON<T>(text);
}

export function parseJSON<T>(text: string): T {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.search(/[[{]/);
    const end = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
    if (start >= 0 && end > start) return JSON.parse(cleaned.slice(start, end + 1)) as T;
    throw new GeminiError("empty", "Model returned invalid JSON", 502);
  }
}

/** Streams visible text chunks from the model (server-sent events). */
export async function* generateStream(opts: GenerateOptions, signal?: AbortSignal): AsyncGenerator<string> {
  const res = await postWithFallback("streamGenerateContent", opts, signal);
  if (!res.body) throw new GeminiError("empty", "No response body", 502);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let any = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const text = extractText(JSON.parse(payload));
        if (text) {
          any = true;
          yield text;
        }
      } catch (e) {
        if (e instanceof GeminiError) throw e;
      }
    }
  }
  if (!any) throw new GeminiError("empty", "Empty model response", 502);
}
