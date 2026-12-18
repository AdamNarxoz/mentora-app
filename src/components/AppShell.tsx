"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Bot,
  Camera,
  CalendarCheck,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  Info,
  Layers,
  ListChecks,
  Lock,
  LogOut,
  Menu,
  Mic,
  Moon,
  NotebookPen,
  ScrollText,
  Settings,
  Sun,
  Upload,
  WifiOff,
  X,
} from "lucide-react";
import { LANGS, useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { StoreProvider, useStore } from "@/context/StoreContext";
import { Alert, Button, Input, Spinner, cx } from "./ui";
import type { DictKey } from "@/lib/i18n/ru";

type NavItem = { href: string; key: DictKey; icon: React.ComponentType<{ className?: string }> };
const NAV: { group: DictKey; items: NavItem[] }[] = [
  {
    group: "nav.groupLearn",
    items: [
      { href: "/", key: "nav.home", icon: Home },
      { href: "/materials", key: "nav.materials", icon: FolderOpen },
      { href: "/documents", key: "nav.documents", icon: FileText },
      { href: "/add", key: "nav.add", icon: Upload },
    ],
  },
  {
    group: "nav.groupAi",
    items: [
      { href: "/assistant", key: "nav.assistant", icon: Bot },
      { href: "/cheatsheets", key: "nav.cheatsheets", icon: ScrollText },
      { href: "/tests", key: "nav.tests", icon: ListChecks },
      { href: "/flashcards", key: "nav.flashcards", icon: Layers },
      { href: "/camera", key: "nav.camera", icon: Camera },
      { href: "/voice", key: "nav.voice", icon: Mic },
    ],
  },
  {
    group: "nav.groupOrganize",
    items: [
      { href: "/planner", key: "nav.planner", icon: CalendarCheck },
      { href: "/journal", key: "nav.journal", icon: NotebookPen },
      { href: "/analytics", key: "nav.analytics", icon: BarChart3 },
      { href: "/settings", key: "nav.settings", icon: Settings },
      { href: "/info", key: "nav.info", icon: Info },
    ],
  },
];

function LangSwitch({ compact }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className="flex rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
      {LANGS.map((l) => (
        <button
          key={l.code}
          onClick={() => setLang(l.code)}
          title={l.label}
          aria-pressed={lang === l.code}
          className={cx(
            "rounded-lg px-2 py-1 text-xs font-semibold transition-colors",
            compact ? "" : "flex-1",
            lang === l.code ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white" : "text-slate-500 hover:text-slate-800 dark:text-slate-400",
          )}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { dark, setMode } = useTheme();
  const { t } = useI18n();
  return (
    <button
      onClick={() => setMode(dark ? "light" : "dark")}
      className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
      aria-label={t("nav.theme")}
      title={t("nav.theme")}
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const logout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.href = "/";
  };
  return (
    <nav className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="mb-6 flex items-center gap-2.5 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{t("app.name")}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{t("app.tagline")}</div>
        </div>
      </Link>
      <div className="flex-1 space-y-5 overflow-y-auto pr-1">
        {NAV.map((g) => (
          <div key={g.group}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{t(g.group)}</div>
            <ul className="space-y-0.5">
              {g.items.map((it) => {
                const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
                const Icon = it.icon;
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white",
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" />
                      {t(it.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <LangSwitch />
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
          <LogOut className="h-4 w-4" /> {t("nav.logout")}
        </button>
      </div>
    </nav>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { t } = useI18n();
  const { offline, status } = useStore();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:block no-print">
        <Sidebar />
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden no-print" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/50" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white p-4 shadow-xl dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <button className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400" onClick={() => setOpen(false)} aria-label={t("common.close")}>
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 no-print">
          <button className="rounded-lg p-2 text-slate-600 dark:text-slate-300 lg:hidden" onClick={() => setOpen(true)} aria-label={t("nav.menu")}>
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900 dark:text-white lg:hidden">
            <BookOpen className="h-5 w-5 text-indigo-600" /> Mentora
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <LangSwitch compact />
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          {offline && (
            <div className="mb-4">
              <Alert kind="warning">
                <span className="inline-flex items-center gap-2">
                  <WifiOff className="h-4 w-4" /> {t("common.offline")}
                </span>
              </Alert>
            </div>
          )}
          {status && !status.aiConfigured && (
            <div className="mb-4">
              <Alert kind="warning">{t("ai.notConfiguredBanner")}</Alert>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

function LoginScreen({ notConfigured, onSuccess }: { notConfigured: boolean; onSuccess: () => void }) {
  const { t } = useI18n();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
      if (res.ok) onSuccess();
      else setErr(res.status === 503 ? t("auth.notConfigured") : t("auth.wrong"));
    } catch {
      setErr(t("ai.err.network"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LangSwitch compact />
        <ThemeToggle />
      </div>
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("auth.title")}</h1>
          <p className="mt-1 text-sm text-slate-500">{t("auth.subtitle")}</p>
        </div>
        {notConfigured ? (
          <Alert>{t("auth.notConfigured")}</Alert>
        ) : (
          <>
            <label htmlFor="pw" className="sr-only">
              {t("auth.password")}
            </label>
            <Input id="pw" type="password" autoComplete="current-password" placeholder={t("auth.password")} value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
            <Button type="submit" className="mt-4 w-full" loading={busy} disabled={!pw}>
              {t("auth.login")}
            </Button>
          </>
        )}
      </form>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const [state, setState] = useState<"checking" | "in" | "out" | "unconfigured">("checking");

  const check = useCallback(async () => {
    try {
      const r = await fetch("/api/auth", { cache: "no-store" });
      const j = await r.json();
      setState(j.authorized ? "in" : j.passwordConfigured ? "out" : "unconfigured");
    } catch {
      setState("out");
    }
  }, []);

  useEffect(() => {
    check();
    const onUnauth = () => setState("out");
    window.addEventListener("mentora:unauthorized", onUnauth);
    return () => window.removeEventListener("mentora:unauthorized", onUnauth);
  }, [check]);

  if (state === "checking") return <Spinner text={t("auth.checking")} />;
  if (state !== "in") return <LoginScreen notConfigured={state === "unconfigured"} onSuccess={() => setState("in")} />;
  return (
    <StoreProvider>
      <Shell>{children}</Shell>
    </StoreProvider>
  );
}
