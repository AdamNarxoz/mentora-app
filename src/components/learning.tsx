"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Pencil, Printer, RotateCcw, Shuffle, Trash2, X } from "lucide-react";
import { downloadText, safeFilename } from "@/lib/client/api";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import type { Cheatsheet, Deck, Quiz, Summary } from "@/lib/types";
import Markdown from "./Markdown";
import { Badge, Button, Card, Input, Textarea, cx, useToast } from "./ui";

/* ----------------------------- Cheatsheet ----------------------------- */

export function DocView({ item, col, onDeleted }: { item: Cheatsheet | Summary; col: "cheatsheets" | "summaries"; onDeleted?: () => void }) {
  const { t, fmtDate } = useI18n();
  const { save, remove } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.content);

  const copy = async () => {
    await navigator.clipboard.writeText(item.content);
    toast(t("common.copied"));
  };
  const del = async () => {
    if (!confirm(t("common.confirmDelete", { name: item.title }))) return;
    await remove(col, item.id);
    toast(t("common.deleted"));
    onDeleted?.();
  };
  const saveEdit = async () => {
    const title = /^#\s+(.+)$/m.exec(draft)?.[1]?.trim() || item.title;
    await save(col, { ...item, content: draft, title } as never);
    setEditing(false);
    toast(t("common.saved"));
  };

  return (
    <Card className="print-area">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Badge color="indigo">{item.lang.toUpperCase()}</Badge>
          {fmtDate(item.createdAt)}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {editing ? (
            <>
              <Button size="sm" onClick={saveEdit}>
                <Check className="h-4 w-4" /> {t("common.save")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => (setEditing(false), setDraft(item.content))}>
                <X className="h-4 w-4" /> {t("common.cancel")}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="secondary" onClick={copy}>
                <Copy className="h-4 w-4" /> {t("common.copy")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> {t("common.print")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => downloadText(`${safeFilename(item.title)}.md`, item.content, "text/markdown")}>
                <Download className="h-4 w-4" /> {t("cs.downloadMd")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => (setDraft(item.content), setEditing(true))}>
                <Pencil className="h-4 w-4" /> {t("cs.editContent")}
              </Button>
              <Button size="sm" variant="ghost" onClick={del} aria-label={t("common.delete")}>
                <Trash2 className="h-4 w-4 text-rose-500" />
              </Button>
            </>
          )}
        </div>
      </div>
      {editing ? <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={24} className="font-mono" /> : <Markdown text={item.content} />}
    </Card>
  );
}

/* -------------------------------- Quiz -------------------------------- */

export function QuizPlayer({ quiz, onExit }: { quiz: Quiz; onExit: () => void }) {
  const { t } = useI18n();
  const { save } = useStore();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const q = quiz.questions[idx];
  const score = answers.reduce<number>((s, a, i) => s + (a === quiz.questions[i].answer ? 1 : 0), 0);

  const finish = async () => {
    setFinished(true);
    const attempt = { date: Date.now(), score, total: quiz.questions.length };
    await save("quizzes", { ...quiz, attempts: [...(quiz.attempts || []), attempt] }).catch(() => undefined);
  };
  const restart = () => {
    setIdx(0);
    setAnswers(quiz.questions.map(() => null));
    setChecked(false);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((score / quiz.questions.length) * 100);
    return (
      <Card>
        <div className="mb-6 text-center">
          <div className={cx("mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full text-3xl font-bold", pct >= 80 ? "bg-emerald-100 text-emerald-700" : pct >= 50 ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700")}>
            {pct}%
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t("tests.result", { score, total: quiz.questions.length })}</h2>
          <p className="mt-1 text-slate-500">{pct >= 80 ? t("tests.great") : pct >= 50 ? t("tests.good") : t("tests.bad")}</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={restart}>
              <RotateCcw className="h-4 w-4" /> {t("common.restart")}
            </Button>
            <Button variant="secondary" onClick={onExit}>
              {t("common.back")}
            </Button>
          </div>
        </div>
        <h3 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("tests.review")}</h3>
        <ol className="space-y-3">
          {quiz.questions.map((qq, i) => {
            const ok = answers[i] === qq.answer;
            return (
              <li key={i} className={cx("rounded-xl border p-3 text-sm", ok ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-500/5" : "border-rose-200 bg-rose-50/50 dark:border-rose-500/30 dark:bg-rose-500/5")}>
                <p className="font-medium text-slate-900 dark:text-white">
                  {i + 1}. {qq.question}
                </p>
                {!ok && answers[i] !== null && (
                  <p className="mt-1 text-rose-700 dark:text-rose-300">
                    {t("tests.yourAnswer")}: {qq.options[answers[i]!]}
                  </p>
                )}
                <p className="mt-1 text-emerald-700 dark:text-emerald-300">✓ {qq.options[qq.answer]}</p>
                {qq.explanation && <p className="mt-1 text-slate-500">{qq.explanation}</p>}
              </li>
            );
          })}
        </ol>
      </Card>
    );
  }

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between text-sm text-slate-500">
        <span>{t("tests.question", { i: idx + 1, n: quiz.questions.length })}</span>
        <button onClick={onExit} className="text-slate-400 hover:text-slate-600" aria-label={t("common.close")}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mb-5 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-1.5 rounded-full bg-indigo-500 transition-all" style={{ width: `${((idx + (checked ? 1 : 0)) / quiz.questions.length) * 100}%` }} />
      </div>
      <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">{q.question}</h2>
      <div className="space-y-2">
        {q.options.map((opt, i) => {
          const selected = answers[idx] === i;
          const correct = checked && i === q.answer;
          const wrong = checked && selected && i !== q.answer;
          return (
            <button
              key={i}
              disabled={checked}
              onClick={() => setAnswers((a) => a.map((v, j) => (j === idx ? i : v)))}
              className={cx(
                "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors",
                correct
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200"
                  : wrong
                    ? "border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-500/10 dark:text-rose-200"
                    : selected
                      ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10"
                      : "border-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800",
              )}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold dark:bg-slate-800">{String.fromCharCode(65 + i)}</span>
              {opt}
            </button>
          );
        })}
      </div>
      {checked && (
        <div className={cx("mt-4 rounded-xl p-3 text-sm", answers[idx] === q.answer ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200" : "bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200")}>
          <p className="font-semibold">{answers[idx] === q.answer ? t("tests.correct") : t("tests.wrong", { answer: q.options[q.answer] })}</p>
          {q.explanation && <p className="mt-1">{q.explanation}</p>}
        </div>
      )}
      <div className="mt-5 flex justify-between gap-2">
        <Button variant="secondary" disabled={idx === 0} onClick={() => (setIdx(idx - 1), setChecked(answers[idx - 1] !== null))}>
          {t("common.prev")}
        </Button>
        {!checked ? (
          <Button disabled={answers[idx] === null} onClick={() => setChecked(true)}>
            {t("tests.check")}
          </Button>
        ) : idx < quiz.questions.length - 1 ? (
          <Button onClick={() => (setIdx(idx + 1), setChecked(answers[idx + 1] !== null))}>{t("common.next")}</Button>
        ) : (
          <Button onClick={finish}>{t("common.finish")}</Button>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------ Flashcards ------------------------------ */

export function DeckStudy({ deck, onExit }: { deck: Deck; onExit: () => void }) {
  const { t } = useI18n();
  const { save } = useStore();
  const [order, setOrder] = useState(() => deck.cards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Record<number, boolean>>(() => Object.fromEntries(deck.cards.map((c, i) => [i, !!c.known])));
  const done = pos >= order.length;
  const card = !done ? deck.cards[order[pos]] : null;

  const mark = (k: boolean) => {
    const next = { ...known, [order[pos]]: k };
    setKnown(next);
    setFlipped(false);
    const newPos = pos + 1;
    setPos(newPos);
    if (newPos >= order.length) {
      save("decks", { ...deck, cards: deck.cards.map((c, i) => ({ ...c, known: !!next[i] })) }).catch(() => undefined);
    }
  };
  const shuffle = () => {
    setOrder((o) => [...o].sort(() => Math.random() - 0.5));
    setPos(0);
    setFlipped(false);
  };
  const repeatUnknown = () => {
    const u = deck.cards.map((_, i) => i).filter((i) => !known[i]);
    setOrder(u.length ? u : deck.cards.map((_, i) => i));
    setPos(0);
    setFlipped(false);
  };
  const knownCount = Object.values(known).filter(Boolean).length;

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between text-sm text-slate-500">
        <span>{done ? deck.title : t("fc.progress", { i: pos + 1, n: order.length })}</span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={shuffle}>
            <Shuffle className="h-4 w-4" /> {t("fc.shuffle")}
          </Button>
          <button onClick={onExit} className="p-1 text-slate-400 hover:text-slate-600" aria-label={t("common.close")}>
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
      {done ? (
        <div className="py-10 text-center">
          <p className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">{t("fc.done", { known: knownCount, total: deck.cards.length })}</p>
          <div className="flex justify-center gap-2">
            <Button onClick={repeatUnknown}>
              <RotateCcw className="h-4 w-4" /> {t("fc.onlyUnknown")}
            </Button>
            <Button variant="secondary" onClick={onExit}>
              {t("common.back")}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flip-card mx-auto h-64 max-w-xl cursor-pointer select-none" onClick={() => setFlipped((f) => !f)}>
            <div className={cx("flip-inner relative h-full w-full", flipped && "flipped")}>
              <div className="flip-face absolute inset-0 flex flex-col items-center justify-center rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-6 text-center dark:border-indigo-500/30 dark:from-indigo-500/10 dark:to-slate-900">
                <p className="text-xl font-semibold text-slate-900 dark:text-white">{card!.front}</p>
                <p className="absolute bottom-3 text-xs text-slate-400">{t("fc.flip")}</p>
              </div>
              <div className="flip-face flip-back absolute inset-0 flex items-center justify-center overflow-y-auto rounded-2xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 text-center dark:border-emerald-500/30 dark:from-emerald-500/10 dark:to-slate-900">
                <p className="text-base text-slate-800 dark:text-slate-100">{card!.back}</p>
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="secondary" onClick={() => mark(false)}>
              <X className="h-4 w-4 text-rose-500" /> {t("fc.dontKnow")}
            </Button>
            <Button onClick={() => mark(true)} variant="success">
              <Check className="h-4 w-4" /> {t("fc.know")}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

export function ManualDeckEditor({ subjectId, onCreated }: { subjectId?: string | null; onCreated: (d: Deck) => void }) {
  const { t, lang } = useI18n();
  const { save } = useStore();
  const [title, setTitle] = useState("");
  const [cards, setCards] = useState([{ front: "", back: "" }]);
  const valid = useMemo(() => title.trim() && cards.some((c) => c.front.trim() && c.back.trim()), [title, cards]);
  const submit = async () => {
    const d = await save("decks", { title: title.trim(), cards: cards.filter((c) => c.front.trim() && c.back.trim()), subjectId: subjectId ?? null, lang });
    onCreated(d);
  };
  return (
    <Card className="space-y-3">
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("common.title")} />
      {cards.map((c, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Input value={c.front} onChange={(e) => setCards(cards.map((x, j) => (j === i ? { ...x, front: e.target.value } : x)))} placeholder={t("fc.front")} />
          <Input value={c.back} onChange={(e) => setCards(cards.map((x, j) => (j === i ? { ...x, back: e.target.value } : x)))} placeholder={t("fc.back")} />
          <Button variant="ghost" onClick={() => setCards(cards.filter((_, j) => j !== i))} disabled={cards.length === 1} aria-label={t("common.delete")}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => setCards([...cards, { front: "", back: "" }])}>
          {t("fc.addCard")}
        </Button>
        <Button onClick={submit} disabled={!valid}>
          {t("common.save")}
        </Button>
      </div>
    </Card>
  );
}
