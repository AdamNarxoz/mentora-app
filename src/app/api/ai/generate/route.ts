import { NextResponse, type NextRequest } from "next/server";
import { guard, newId } from "@/lib/server/guard";
import { backend } from "@/lib/server/store";
import { aiErrorResponse, makeCheatsheet, makeFlashcards, makePlan, makeQuiz, makeSummary, normLang } from "@/lib/server/ai";
import type { Cheatsheet, Deck, Quiz, Summary, Task } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Generates a cheatsheet / test / flashcard deck / summary with Gemini and saves it. */
export async function POST(req: NextRequest) {
  const denied = await guard(req);
  if (denied) return denied;
  let b: {
    kind?: string;
    lang?: string;
    topic?: string;
    fileIds?: string[];
    subjectId?: string | null;
    count?: number;
    difficulty?: string;
    detail?: string;
    today?: string;
  };
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  const lang = normLang(b.lang);
  const topic = String(b.topic || "").slice(0, 500);
  const fileIds = Array.isArray(b.fileIds) ? b.fileIds.filter((x) => typeof x === "string").slice(0, 5) : [];
  const subjectId = typeof b.subjectId === "string" && b.subjectId ? b.subjectId : null;
  const now = Date.now();
  const base = { id: newId(), createdAt: now, updatedAt: now, subjectId, lang };
  try {
    switch (b.kind) {
      case "cheatsheet": {
        const r = await makeCheatsheet(lang, topic, fileIds, String(b.detail || "normal"));
        const item: Cheatsheet = { ...base, title: r.title, topic, content: r.content, sourceFileIds: fileIds };
        await backend().put("cheatsheets", item);
        return NextResponse.json(item);
      }
      case "quiz": {
        const r = await makeQuiz(lang, topic, fileIds, Number(b.count) || 10, String(b.difficulty || "medium"));
        const item: Quiz = { ...base, title: r.title, questions: r.questions, attempts: [] };
        await backend().put("quizzes", item);
        return NextResponse.json(item);
      }
      case "flashcards": {
        const r = await makeFlashcards(lang, topic, fileIds, Number(b.count) || 15);
        const item: Deck = { ...base, title: r.title, cards: r.cards };
        await backend().put("decks", item);
        return NextResponse.json(item);
      }
      case "summary": {
        if (!fileIds[0]) return NextResponse.json({ error: "empty" }, { status: 400 });
        const r = await makeSummary(lang, fileIds[0]);
        const item: Summary = { ...base, fileId: fileIds[0], title: r.title, content: r.content };
        await backend().put("summaries", item);
        return NextResponse.json(item);
      }
      case "plan": {
        const today = /^\d{4}-\d{2}-\d{2}$/.test(String(b.today)) ? String(b.today) : new Date().toISOString().slice(0, 10);
        const tasks = await makePlan(lang, topic, today);
        const saved: Task[] = [];
        for (const [i, tk] of tasks.entries()) {
          const item: Task = { id: newId(), createdAt: now + i, updatedAt: now + i, title: tk.title, due: tk.due, priority: tk.priority, done: false, subjectId };
          await backend().put("tasks", item);
          saved.push(item);
        }
        return NextResponse.json({ tasks: saved });
      }
      default:
        return NextResponse.json({ error: "bad_kind" }, { status: 400 });
    }
  } catch (e) {
    return aiErrorResponse(e);
  }
}
