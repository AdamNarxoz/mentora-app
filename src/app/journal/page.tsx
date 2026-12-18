"use client";

import { useState } from "react";
import { NotebookPen, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { todayISO } from "@/lib/client/api";
import { SubjectSelect } from "@/components/files";
import { Badge, Button, Card, Empty, Input, Label, PageHeader, Spinner, Textarea } from "@/components/ui";

export default function JournalPage() {
  const { t, fmtDate } = useI18n();
  const { data, save, remove, loaded } = useStore();
  const [date, setDate] = useState(todayISO());
  const [minutes, setMinutes] = useState(30);
  const [note, setNote] = useState("");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const entries = data.journal.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const total = entries.reduce((s, e) => s + (e.minutes || 0), 0);

  return (
    <div>
      <PageHeader icon={<NotebookPen className="h-5 w-5" />} title={t("journal.title")} subtitle={t("journal.subtitle")} />
      <Card className="mb-6">
        <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("journal.new")}</h2>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (minutes <= 0) return;
            await save("journal", { date, minutes, note: note.trim(), subjectId });
            setNote("");
          }}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>{t("common.date")}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} max={todayISO()} />
            </div>
            <div>
              <Label>{t("journal.minutes")}</Label>
              <Input type="number" min={1} max={1440} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
            </div>
            <div>
              <Label>{t("common.subject")}</Label>
              <SubjectSelect value={subjectId} onChange={setSubjectId} />
            </div>
          </div>
          <div>
            <Label>{t("journal.note")}</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder={t("journal.notePlaceholder")} maxLength={1000} />
          </div>
          <Button type="submit" disabled={minutes <= 0}>
            <Plus className="h-4 w-4" /> {t("common.add")}
          </Button>
        </form>
      </Card>
      {entries.length > 0 && <p className="mb-3 text-sm text-slate-500">{t("journal.total", { n: total })}</p>}
      {!loaded ? (
        <Spinner />
      ) : entries.length === 0 ? (
        <Empty icon={<NotebookPen className="h-10 w-10" />} text={t("journal.empty")} />
      ) : (
        <ul className="space-y-2">
          {entries.map((e) => {
            const subject = data.subjects.find((s) => s.id === e.subjectId);
            return (
              <li key={e.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <div className="w-16 shrink-0 text-center">
                  <div className="text-lg font-bold text-indigo-600">{e.minutes}</div>
                  <div className="text-xs text-slate-500">{t("common.minutes")}</div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {fmtDate(e.date + "T00:00:00")}
                    {subject && <Badge color="indigo">{subject.name}</Badge>}
                  </div>
                  {e.note && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">{e.note}</p>}
                </div>
                <button onClick={() => remove("journal", e.id)} className="p-1.5 text-slate-400 hover:text-rose-500" aria-label={t("common.delete")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
