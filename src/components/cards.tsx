"use client";

import { Layers, Play, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import type { Deck, Quiz } from "@/lib/types";
import { Badge, Button, Card, useToast } from "./ui";

export function QuizCard({ quiz, onPlay }: { quiz: Quiz; onPlay: () => void }) {
  const { t, fmtDate } = useI18n();
  const { remove, data } = useStore();
  const toast = useToast();
  const best = quiz.attempts?.length ? quiz.attempts.reduce((b, a) => (a.score / a.total > b.score / b.total ? a : b)) : null;
  const subject = data.subjects.find((s) => s.id === quiz.subjectId)?.name;
  return (
    <Card className="flex h-full flex-col">
      <h3 className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{quiz.title}</h3>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{t("tests.questions", { n: quiz.questions.length })}</Badge>
        {best && <Badge color={best.score / best.total >= 0.8 ? "green" : "amber"}>{t("tests.bestScore", { score: best.score, total: best.total })}</Badge>}
        {quiz.attempts?.length ? <Badge color="indigo">{t("tests.attempts", { n: quiz.attempts.length })}</Badge> : null}
      </div>
      <p className="mt-2 text-xs text-slate-400">
        {fmtDate(quiz.createdAt)} {subject ? `· ${subject}` : ""}
      </p>
      <div className="mt-auto flex gap-2 pt-4">
        <Button size="sm" onClick={onPlay}>
          <Play className="h-4 w-4" /> {t("tests.take")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("common.delete")}
          onClick={async () => {
            if (confirm(t("common.confirmDelete", { name: quiz.title }))) {
              await remove("quizzes", quiz.id);
              toast(t("common.deleted"));
            }
          }}
        >
          <Trash2 className="h-4 w-4 text-rose-500" />
        </Button>
      </div>
    </Card>
  );
}


export function DeckCard({ deck, onStudy }: { deck: Deck; onStudy: () => void }) {
  const { t, fmtDate } = useI18n();
  const { remove, data } = useStore();
  const toast = useToast();
  const known = deck.cards.filter((c) => c.known).length;
  const subject = data.subjects.find((s) => s.id === deck.subjectId)?.name;
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-start gap-2">
        <Layers className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
        <h3 className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{deck.title}</h3>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{t("fc.cards", { n: deck.cards.length })}</Badge>
        {known > 0 && <Badge color="green">{t("fc.know")}: {known}</Badge>}
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
        <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${deck.cards.length ? (known / deck.cards.length) * 100 : 0}%` }} />
      </div>
      <p className="mt-2 text-xs text-slate-400">
        {fmtDate(deck.createdAt)} {subject ? `· ${subject}` : ""}
      </p>
      <div className="mt-auto flex gap-2 pt-4">
        <Button size="sm" onClick={onStudy}>
          <Play className="h-4 w-4" /> {t("fc.study")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={t("common.delete")}
          onClick={async () => {
            if (confirm(t("common.confirmDelete", { name: deck.title }))) {
              await remove("decks", deck.id);
              toast(t("common.deleted"));
            }
          }}
        >
          <Trash2 className="h-4 w-4 text-rose-500" />
        </Button>
      </div>
    </Card>
  );
}
