"use client";

import { BarChart3 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { todayISO } from "@/lib/client/api";
import { Card, Empty, PageHeader } from "@/components/ui";

function Bars({ items, unit }: { items: { label: string; value: number; title?: string }[]; unit?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="flex h-44 items-end gap-1.5">
      {items.map((it, i) => (
        <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${it.title || it.label}: ${it.value}${unit || ""}`}>
          <span className="text-[10px] text-slate-500 opacity-0 group-hover:opacity-100">{it.value}</span>
          <div className="w-full rounded-t-md bg-indigo-500/80 transition-colors group-hover:bg-indigo-600" style={{ height: `${(it.value / max) * 100}%`, minHeight: it.value ? 3 : 0 }} />
          <span className="truncate text-[10px] text-slate-400">{it.label}</span>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const { t, fmtDate } = useI18n();
  const { data } = useStore();
  const days = Array.from({ length: 14 }, (_, i) => todayISO(new Date(Date.now() - (13 - i) * 86400000)));
  const perDay = days.map((d) => ({
    label: fmtDate(d + "T00:00:00", { day: "numeric" }),
    title: fmtDate(d + "T00:00:00", { day: "numeric", month: "short" }),
    value: data.journal.filter((j) => j.date === d).reduce((s, j) => s + j.minutes, 0),
  }));
  const attempts = data.quizzes
    .flatMap((q) => (q.attempts || []).map((a) => ({ ...a, title: q.title })))
    .sort((a, b) => a.date - b.date)
    .slice(-12);
  const avg = attempts.length ? Math.round((attempts.reduce((s, a) => s + a.score / a.total, 0) / attempts.length) * 100) : 0;
  const totalMinutes = data.journal.reduce((s, j) => s + j.minutes, 0);
  const tasksDone = data.tasks.filter((x) => x.done).length;
  const cardsKnown = data.decks.reduce((s, d) => s + d.cards.filter((c) => c.known).length, 0);
  const bySubject = [...data.subjects.map((s) => ({ id: s.id as string | null, name: s.name, color: s.color })), { id: null, name: t("common.none"), color: "#94a3b8" }]
    .map((s) => ({ ...s, minutes: data.journal.filter((j) => j.subjectId === s.id).reduce((a, j) => a + j.minutes, 0) }))
    .filter((s) => s.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
  const hasData = totalMinutes > 0 || attempts.length > 0 || tasksDone > 0;

  const kpis = [
    { label: t("analytics.totalMinutes"), value: totalMinutes },
    { label: t("analytics.avgScore"), value: attempts.length ? `${avg}%` : "—" },
    { label: t("analytics.tasksDone"), value: tasksDone },
    { label: t("analytics.cardsKnown"), value: cardsKnown },
  ];

  return (
    <div>
      <PageHeader icon={<BarChart3 className="h-5 w-5" />} title={t("analytics.title")} subtitle={t("analytics.subtitle")} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{k.value}</div>
            <div className="text-xs text-slate-500">{k.label}</div>
          </Card>
        ))}
      </div>
      {!hasData ? (
        <Empty icon={<BarChart3 className="h-10 w-10" />} text={t("analytics.noData")} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-4 font-semibold text-slate-900 dark:text-white">{t("analytics.minutesWeek")}</h2>
            <Bars items={perDay} unit={` ${t("common.minutes")}`} />
          </Card>
          <Card>
            <h2 className="mb-4 font-semibold text-slate-900 dark:text-white">{t("analytics.testScores")}</h2>
            {attempts.length ? (
              <Bars items={attempts.map((a, i) => ({ label: String(i + 1), title: a.title, value: Math.round((a.score / a.total) * 100) }))} unit="%" />
            ) : (
              <p className="text-sm text-slate-500">{t("tests.empty")}</p>
            )}
          </Card>
          <Card className="lg:col-span-2">
            <h2 className="mb-4 font-semibold text-slate-900 dark:text-white">{t("analytics.bySubject")}</h2>
            {bySubject.length ? (
              <div className="space-y-3">
                {bySubject.map((s) => (
                  <div key={String(s.id)}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-slate-700 dark:text-slate-200">{s.name}</span>
                      <span className="text-slate-500">
                        {s.minutes} {t("common.minutes")}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-2 rounded-full" style={{ width: `${(s.minutes / bySubject[0].minutes) * 100}%`, background: s.color }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t("journal.empty")}</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
