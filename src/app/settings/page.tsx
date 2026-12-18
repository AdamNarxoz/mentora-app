"use client";

import { useRef, useState } from "react";
import { Download, LogOut, Settings, Upload, Zap } from "lucide-react";
import { LANGS, useI18n } from "@/context/I18nContext";
import { useTheme, type ThemeMode } from "@/context/ThemeContext";
import { useStore } from "@/context/StoreContext";
import { api, downloadText, todayISO } from "@/lib/client/api";
import { Alert, Badge, Button, Card, PageHeader, cx, useToast } from "@/components/ui";

export default function SettingsPage() {
  const { t, lang, setLang, aiError } = useI18n();
  const { mode, setMode } = useTheme();
  const { status, refresh } = useStore();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const testAi = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await api<{ ms: number }>("/api/ai/ping", { method: "POST" });
      setTestResult({ ok: true, text: t("settings.aiTestOk", { ms: r.ms }) });
    } catch (e) {
      setTestResult({ ok: false, text: aiError(e) });
    } finally {
      setTesting(false);
    }
  };

  const exportData = async () => {
    setBusy(true);
    try {
      const d = await api("/api/data?full=1");
      downloadText(`mentora-backup-${todayISO()}.json`, JSON.stringify({ app: "mentora", version: 3, exportedAt: new Date().toISOString(), data: d }, null, 2), "application/json");
    } catch {
      toast(t("common.error"), "error");
    } finally {
      setBusy(false);
    }
  };

  const importData = async (file: File) => {
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text());
      const r = await api<{ count: number }>("/api/data", { method: "POST", json: parsed.data || parsed });
      await refresh();
      toast(t("settings.imported", { n: r.count }));
    } catch {
      toast(t("common.error"), "error");
    } finally {
      setBusy(false);
    }
  };

  const themes: { id: ThemeMode; label: string }[] = [
    { id: "light", label: t("settings.light") },
    { id: "dark", label: t("settings.dark") },
    { id: "system", label: t("settings.system") },
  ];

  const seg = (active: boolean) =>
    cx("rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors", active ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200" : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800");

  return (
    <div className="max-w-3xl">
      <PageHeader icon={<Settings className="h-5 w-5" />} title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <div className="space-y-4">
        <Card>
          <h2 className="font-semibold text-slate-900 dark:text-white">{t("settings.language")}</h2>
          <p className="mb-3 text-sm text-slate-500">{t("settings.languageHint")}</p>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => (
              <button key={l.code} onClick={() => setLang(l.code)} className={seg(lang === l.code)} aria-pressed={lang === l.code}>
                {l.label}
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("settings.theme")}</h2>
          <div className="flex flex-wrap gap-2">
            {themes.map((th) => (
              <button key={th.id} onClick={() => setMode(th.id)} className={seg(mode === th.id)} aria-pressed={mode === th.id}>
                {th.label}
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("settings.ai")}</h2>
          <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-slate-500">{t("settings.aiStatus")}</dt>
            <dd>{status ? <Badge color={status.aiConfigured ? "green" : "red"}>{status.aiConfigured ? t("settings.aiOk") : t("settings.aiMissing")}</Badge> : "…"}</dd>
            <dt className="text-slate-500">{t("settings.model")}</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-200">{status?.model || "…"}</dd>
            <dt className="text-slate-500">{t("settings.storage")}</dt>
            <dd className="text-slate-800 dark:text-slate-200">{status ? (status.storage === "blobs" ? t("settings.storageBlobs") : t("settings.storageSqlite")) : "…"}</dd>
          </dl>
          <Button variant="secondary" onClick={testAi} loading={testing}>
            <Zap className="h-4 w-4" /> {t("settings.aiTest")}
          </Button>
          {testResult && (
            <div className="mt-3">
              <Alert kind={testResult.ok ? "success" : "error"}>{testResult.text}</Alert>
            </div>
          )}
        </Card>
        <Card>
          <h2 className="font-semibold text-slate-900 dark:text-white">{t("settings.data")}</h2>
          <p className="mb-3 text-sm text-slate-500">{t("settings.exportHint")}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={exportData} loading={busy}>
              <Download className="h-4 w-4" /> {t("settings.export")}
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload className="h-4 w-4" /> {t("settings.import")}
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => (e.target.files?.[0] && importData(e.target.files[0]), (e.target.value = ""))} />
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("settings.account")}</h2>
          <Button
            variant="secondary"
            onClick={async () => {
              await fetch("/api/auth", { method: "DELETE" });
              window.location.href = "/";
            }}
          >
            <LogOut className="h-4 w-4" /> {t("nav.logout")}
          </Button>
        </Card>
      </div>
    </div>
  );
}
