"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarCheck, FileText, FolderOpen, Layers, ListChecks, ScrollText, Send, Sparkles, Timer, Upload } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { todayISO } from "@/lib/client/api";
import { Card, Input, Button, cx } from "@/components/ui";

export default function HomePage() {
  const { t, fmtDate } = useI18n();
  const { data } = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");

  const weekAgo = todayISO(new Date(Date.now() - 6 * 86400000));
  const minutes = data.journal.filter((j) => j.date >= weekAgo).reduce((s, j) => s + (j.minutes || 0), 0);
  const testsTaken = data.quizzes.reduce((s, q) => s + (q.attempts?.length || 0), 0);
  const upcoming = data.tasks
    .filter((x) => !x.done)
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))
    .slice(0, 5);
  const recent = [
    ...data.cheatsheets.map((c) => ({ id: c.id, title: c.title, at: c.createdAt, href: `/cheatsheets?id=${c.id}`, icon: ScrollText })),
    ...data.quizzes.map((c) => ({ id: c.id, title: c.title, at: c.createdAt, href: `/tests?id=${c.id}`, icon: ListChecks })),
    ...data.decks.map((c) => ({ id: c.id, title: c.title, at: c.createdAt, href: `/flashcards?id=${c.id}`, icon: Layers })),
    ...data.files.map((c) => ({ id: c.id, title: c.name, at: c.createdAt, href: `/documents`, icon: FileText })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);

  const stats = [
    { label: t("home.statSubjects"), value: data.subjects.length, icon: FolderOpen, color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10" },
    { label: t("home.statFiles"), value: data.files.length, icon: FileText, color: "text-sky-600 bg-sky-50 dark:bg-sky-500/10" },
    { label: t("home.statCheatsheets"), value: data.cheatsheets.length, icon: ScrollText, color: "text-violet-600 bg-violet-50 dark:bg-violet-500/10" },
    { label: t("home.statTests"), value: testsTaken, icon: ListChecks, color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10" },
    { label: t("home.statMinutes"), value: minutes, icon: Timer, color: "text-amber-600 bg-amber-50 dark:bg-amber-500/10" },
  ];
  const quick = [
    { href: "/cheatsheets?new=1", label: t("home.quickCheatsheet"), icon: ScrollText },
    { href: "/tests?new=1", label: t("home.quickTest"), icon: ListChecks },
    { href: "/flashcards?new=1", label: t("home.quickCards"), icon: Layers },
    { href: "/add", label: t("home.quickUpload"), icon: Upload },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-lg sm:p-8">
        <h1 className="text-2xl font-bold sm:text-3xl">{t("home.greeting")}</h1>
        <p className="mt-1 text-indigo-100">{t("home.subtitle")}</p>
        <form
          className="mt-5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) router.push(`/assistant?q=${encodeURIComponent(q.trim())}`);
          }}
        >
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("home.askPlaceholder")} className="h-12 border-0 bg-white/95 text-slate-900 dark:bg-white/95 dark:text-slate-900" aria-label={t("home.askPlaceholder")} />
          <Button type="submit" size="lg" variant="light" disabled={!q.trim()}>
            <Send className="h-4 w-4" /> <span className="hidden sm:inline">{t("home.ask")}</span>
          </Button>
        </form>
      </div>

      <section>
        <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("home.quick")}</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quick.map((a) => (
            <Link key={a.href} href={a.href} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-500/10">
                <a.icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{a.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("home.stats")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <Card key={s.label} className="p-4">
              <div className={cx("mb-2 inline-flex rounded-lg p-2", s.color)}>
                <s.icon className="h-4 w-4" />
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</div>
              <div className="text-xs text-slate-500">{s.label}</div>
            </Card>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <CalendarCheck className="h-4 w-4 text-indigo-500" /> {t("home.upcoming")}
            </h2>
            <Link href="/planner" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
              {t("common.open")}
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="text-sm text-slate-500">{t("home.noTasks")}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcoming.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="truncate text-slate-800 dark:text-slate-200">{x.title}</span>
                  {x.due && <span className={cx("shrink-0 text-xs", x.due < todayISO() ? "text-rose-600" : "text-slate-500")}>{fmtDate(x.due + "T00:00:00", { day: "numeric", month: "short" })}</span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-indigo-500" /> {t("home.recent")}
          </h2>
          {recent.length === 0 ? (
            <p className="text-sm text-slate-500">{t("home.noRecent")}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={r.href} className="flex items-center gap-3 py-2 text-sm hover:text-indigo-600">
                    <r.icon className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1 truncate text-slate-800 dark:text-slate-200">{r.title}</span>
                    <span className="shrink-0 text-xs text-slate-400">{fmtDate(r.at, { day: "numeric", month: "short" })}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
