import "server-only";
import { NextResponse } from "next/server";
import type { FileItem, Lang, Question, Card } from "@/lib/types";
import { backend } from "./store";
import { aiMimeType, needsAiExtraction } from "./extract";
import { GeminiError, generate, generateJSON, type Part } from "./gemini";

export function langName(lang: Lang) {
  return lang === "kz" ? "Kazakh (қазақ тілі)" : lang === "en" ? "English" : "Russian (русский язык)";
}

export function normLang(v: unknown): Lang {
  return v === "kz" || v === "en" ? v : "ru";
}

const MAX_CONTEXT_CHARS = 60_000;
const MAX_INLINE_BYTES = 14 * 1024 * 1024;

/** Builds prompt parts from saved materials: extracted text, or the original PDF/image if no text yet. */
export async function materialParts(fileIds: string[]): Promise<{ parts: Part[]; names: string[] }> {
  if (!fileIds.length) return { parts: [], names: [] };
  const all = (await backend().list("files")) as FileItem[];
  const files = fileIds.map((id) => all.find((f) => f.id === id)).filter(Boolean) as FileItem[];
  const parts: Part[] = [];
  const names: string[] = [];
  let budget = MAX_CONTEXT_CHARS;
  let inlineBytes = 0;
  for (const f of files) {
    names.push(f.name);
    if (f.text && f.text.trim()) {
      const chunk = f.text.slice(0, Math.max(2000, Math.floor(budget / Math.max(1, files.length))));
      budget -= chunk.length;
      parts.push({ text: `### Material: ${f.name}\n${chunk}` });
    } else if (f.hasBlob && needsAiExtraction(f.name, f.mime) && inlineBytes + f.size <= MAX_INLINE_BYTES) {
      const buf = await backend().getFile(f.id);
      if (buf) {
        inlineBytes += buf.length;
        parts.push({ text: `### Material: ${f.name} (attached file)` });
        parts.push({ inlineData: { mimeType: aiMimeType(f.name, f.mime), data: buf.toString("base64") } });
      }
    }
  }
  return { parts, names };
}

/** Drops chit-chat before the first Markdown heading ("Here is your summary:"). */
function stripPreamble(md: string) {
  const m = /^#\s/m.exec(md);
  return m && m.index > 0 && m.index < 400 ? md.slice(m.index) : md;
}

const BASE_RULES = (lang: Lang) =>
  `You are Mentora AI, a friendly and precise study assistant for school and university students in Kazakhstan.
Always write the final answer in ${langName(lang)}, regardless of the language of the source materials, unless the user explicitly asks for another language.
Be factually accurate. If you are not sure, say so. Do not invent sources.
Never use LaTeX or $ delimiters. Write formulas in plain text with Unicode symbols, e.g. F = m·a, E = mc², v = s / t, √x, x₁, ≤, ≥, ≠, π, Δ, →.`;

export function chatSystem(lang: Lang, hasMaterials: boolean) {
  return `${BASE_RULES(lang)}
Answer the user's question directly and to the point, then explain step by step when useful. Use Markdown: short headings, lists, **bold** key terms, tables when helpful.
If the user writes in a different language than ${langName(lang)}, reply in the user's language.
${hasMaterials ? "The user attached study materials. Base your answer on them first, and say when information is not in the materials." : ""}
You cannot browse the internet; for very recent events say that your knowledge may be outdated.`;
}

export async function makeCheatsheet(lang: Lang, topic: string, fileIds: string[], detail: string) {
  const { parts, names } = await materialParts(fileIds);
  if (!topic.trim() && !parts.length) throw new GeminiError("empty", "No topic or materials", 400);
  const length =
    detail === "short" ? "very compact (about one page)" : detail === "detailed" ? "detailed (2-3 pages)" : "compact (1-2 pages)";
  const system = `${BASE_RULES(lang)}
You create exam cheat sheets (шпаргалки). Format strictly in Markdown:
- Start with "# <title>".
- Use "## " sections, bullet points, **bold** key terms, definitions, formulas, dates, rules and short examples.
- Add a "## " section with the most important points to remember at the end.
- Use tables where comparison is useful.
- Length: ${length}. No introductions or chit-chat, only the cheat sheet.`;
  const ask = topic.trim()
    ? `Create a cheat sheet on the topic: "${topic.trim()}".${parts.length ? " Use the attached materials as the main source." : ""}`
    : `Create a cheat sheet based on the attached materials (${names.join(", ")}).`;
  const content = await generate({
    system,
    contents: [{ role: "user", parts: [...parts, { text: ask }] }],
    temperature: 0.4,
    maxOutputTokens: 6000,
  });
  const clean = stripPreamble(content.trim());
  const title = /^#\s+(.+)$/m.exec(clean)?.[1]?.trim() || topic.trim() || names[0] || "Cheatsheet";
  return { title, content: clean };
}

export async function makeQuiz(lang: Lang, topic: string, fileIds: string[], count: number, difficulty: string) {
  const { parts, names } = await materialParts(fileIds);
  if (!topic.trim() && !parts.length) throw new GeminiError("empty", "No topic or materials", 400);
  const n = Math.min(20, Math.max(3, count || 10));
  const system = `${BASE_RULES(lang)}
You write multiple-choice tests. Return ONLY JSON of the form:
{"title": string, "questions": [{"question": string, "options": [string, string, string, string], "answer": number (0-3, index of the correct option), "explanation": string}]}
Rules: exactly ${n} questions, exactly 4 options each, exactly one correct option, vary the position of the correct answer, difficulty: ${difficulty || "medium"}. Explanations are 1-2 sentences.`;
  const ask = topic.trim()
    ? `Topic: "${topic.trim()}".${parts.length ? " Base the questions on the attached materials." : ""}`
    : `Base the questions on the attached materials (${names.join(", ")}).`;
  const data = await generateJSON<{ title?: string; questions?: Question[] }>({
    system,
    contents: [{ role: "user", parts: [...parts, { text: ask }] }],
    temperature: 0.5,
    maxOutputTokens: 8000,
  });
  const questions = (data.questions || [])
    .filter((q) => q && typeof q.question === "string" && Array.isArray(q.options) && q.options.length >= 2)
    .map((q) => ({
      question: String(q.question),
      options: q.options.slice(0, 6).map(String),
      answer: Math.min(Math.max(0, Number(q.answer) || 0), q.options.length - 1),
      explanation: String(q.explanation || ""),
    }));
  if (!questions.length) throw new GeminiError("empty", "No questions generated", 502);
  return { title: data.title?.trim() || topic.trim() || names[0] || "Test", questions };
}

export async function makeFlashcards(lang: Lang, topic: string, fileIds: string[], count: number) {
  const { parts, names } = await materialParts(fileIds);
  if (!topic.trim() && !parts.length) throw new GeminiError("empty", "No topic or materials", 400);
  const n = Math.min(40, Math.max(5, count || 15));
  const system = `${BASE_RULES(lang)}
You make study flashcards. Return ONLY JSON: {"title": string, "cards": [{"front": string, "back": string}]}
Exactly ${n} cards. Front: a term, question or concept (short). Back: a clear, concise answer (1-3 sentences).`;
  const ask = topic.trim()
    ? `Topic: "${topic.trim()}".${parts.length ? " Use the attached materials." : ""}`
    : `Use the attached materials (${names.join(", ")}).`;
  const data = await generateJSON<{ title?: string; cards?: Card[] }>({
    system,
    contents: [{ role: "user", parts: [...parts, { text: ask }] }],
    temperature: 0.5,
    maxOutputTokens: 6000,
  });
  const cards = (data.cards || [])
    .filter((c) => c && c.front && c.back)
    .map((c) => ({ front: String(c.front), back: String(c.back) }));
  if (!cards.length) throw new GeminiError("empty", "No cards generated", 502);
  return { title: data.title?.trim() || topic.trim() || names[0] || "Flashcards", cards };
}

export async function makeSummary(lang: Lang, fileId: string) {
  const { parts, names } = await materialParts([fileId]);
  if (!parts.length) throw new GeminiError("empty", "File has no readable content", 400);
  const system = `${BASE_RULES(lang)}
You write structured study summaries (конспект) in Markdown: "# title", then "## " sections with key ideas, definitions, examples, and a final "## " section with conclusions. Keep it clear and complete but concise.`;
  const content = await generate({
    system,
    contents: [{ role: "user", parts: [...parts, { text: `Write a study summary of "${names[0]}".` }] }],
    temperature: 0.4,
    maxOutputTokens: 6000,
  });
  const clean = stripPreamble(content.trim());
  const title = /^#\s+(.+)$/m.exec(clean)?.[1]?.trim() || names[0];
  return { title, content: clean };
}

export async function makePlan(lang: Lang, goal: string, today: string) {
  if (!goal.trim()) throw new GeminiError("empty", "No goal", 400);
  const system = `${BASE_RULES(lang)}
You are a study planner. Today is ${today}. Split the student's goal into 5-14 concrete, actionable study tasks with due dates (YYYY-MM-DD, not before today) spread realistically. Return ONLY JSON: {"tasks": [{"title": string, "due": "YYYY-MM-DD", "priority": "low" | "medium" | "high"}]}`;
  const data = await generateJSON<{ tasks?: { title: string; due: string; priority: string }[] }>({
    system,
    contents: [{ role: "user", parts: [{ text: goal.trim() }] }],
    temperature: 0.5,
    maxOutputTokens: 3000,
  });
  const tasks = (data.tasks || [])
    .filter((x) => x && x.title)
    .map((x) => ({
      title: String(x.title).slice(0, 200),
      due: /^\d{4}-\d{2}-\d{2}$/.test(String(x.due)) ? String(x.due) : null,
      priority: (["low", "medium", "high"].includes(x.priority) ? x.priority : "medium") as "low" | "medium" | "high",
    }));
  if (!tasks.length) throw new GeminiError("empty", "No tasks generated", 502);
  return tasks;
}

/** OCR / PDF text extraction via Gemini. */
export async function aiExtractText(name: string, mime: string, buf: Buffer) {
  return generate({
    system:
      "You are an OCR engine. Transcribe ALL readable text from the document exactly as written, preserving the original language (Russian, Kazakh, English or other), paragraphs and lists. For tables use Markdown tables. For handwriting, transcribe as best you can. Output only the transcribed text, no comments.",
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: aiMimeType(name, mime), data: buf.toString("base64") } },
          { text: "Transcribe the text of this document." },
        ],
      },
    ],
    temperature: 0,
    maxOutputTokens: 16000,
  });
}

export function aiErrorResponse(e: unknown) {
  if (e instanceof GeminiError) {
    console.error("[gemini]", e.code, e.message);
    return NextResponse.json({ error: e.code, detail: e.message }, { status: e.status });
  }
  console.error("[ai]", e);
  return NextResponse.json({ error: "unknown", detail: (e as Error)?.message || "" }, { status: 500 });
}
