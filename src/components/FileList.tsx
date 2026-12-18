"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Download, Eye, FileSearch, ListChecks, MoreHorizontal, NotebookText, ScrollText, Trash2 } from "lucide-react";
import { api, formatBytes } from "@/lib/client/api";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import type { Summary } from "@/lib/types";
import { FileTextModal, StatusBadge, SubjectSelect, fileIcon, useUploader } from "./files";
import { DocView } from "./learning";
import { Button, Empty, Modal, Spinner, useToast } from "./ui";

function FileRow({ f, onText, onSummary }: { f: FileMeta; onText: () => void; onSummary: (s: Summary) => void }) {
  const { t, lang, fmtDate, aiError } = useI18n();
  const { data, save, remove, put } = useStore();
  const { recognize } = useUploader();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<"" | "ocr" | "summary">("");
  const [menu, setMenu] = useState(false);
  const Icon = fileIcon(f.name);
  const summary = data.summaries.find((s) => s.fileId === f.id);
  const canRecognize = f.hasBlob && (f.extractStatus === "pending" || f.extractStatus === "failed") && /\.(pdf|png|jpe?g|webp|heic)$/i.test(f.name);
  const hasContent = f.extractStatus === "ready" || canRecognize;

  const doSummary = async () => {
    if (summary) return onSummary(summary);
    setBusy("summary");
    try {
      const s = await api<Summary>("/api/ai/generate", { method: "POST", json: { kind: "summary", lang, fileIds: [f.id], subjectId: f.subjectId } });
      put("summaries", s);
      onSummary(s);
    } catch (e) {
      toast(aiError(e), "error");
    } finally {
      setBusy("");
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="rounded-lg bg-slate-100 p-2 text-slate-500 dark:bg-slate-800">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-slate-900 dark:text-white">{f.name}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>{formatBytes(f.size)}</span>
          <span>·</span>
          <span>{fmtDate(f.createdAt)}</span>
          {f.subjectId && <span>· {data.subjects.find((s) => s.id === f.subjectId)?.name}</span>}
          <StatusBadge f={f} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {canRecognize && (
          <Button size="sm" variant="secondary" loading={busy === "ocr"} onClick={async () => (setBusy("ocr"), await recognize(f.id), setBusy(""))}>
            <FileSearch className="h-4 w-4" /> {busy === "ocr" ? t("files.recognizing") : t("files.recognize")}
          </Button>
        )}
        {f.extractStatus === "ready" && (
          <Button size="sm" variant="ghost" onClick={onText} title={t("files.viewText")}>
            <Eye className="h-4 w-4" /> <span className="hidden sm:inline">{t("files.viewText")}</span>
          </Button>
        )}
        {hasContent && (
          <Button size="sm" variant="ghost" loading={busy === "summary"} onClick={doSummary} title={t("files.makeSummary")}>
            <NotebookText className="h-4 w-4" /> <span className="hidden sm:inline">{summary ? t("files.summary") : t("files.makeSummary")}</span>
          </Button>
        )}
        <div className="relative">
          <Button size="sm" variant="ghost" onClick={() => setMenu((m) => !m)} aria-label={t("nav.menu")}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
              <div className="absolute right-0 z-20 mt-1 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {hasContent && (
                  <>
                    <MenuItem icon={Bot} label={t("camera.useInAssistant")} onClick={() => router.push(`/assistant?file=${f.id}`)} />
                    <MenuItem icon={ScrollText} label={t("cs.create")} onClick={() => router.push(`/cheatsheets?file=${f.id}`)} />
                    <MenuItem icon={ListChecks} label={t("tests.create")} onClick={() => router.push(`/tests?file=${f.id}`)} />
                  </>
                )}
                {f.hasBlob && (
                  <a href={`/api/files/${f.id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800">
                    <Download className="h-4 w-4" /> {t("common.download")}
                  </a>
                )}
                <div className="px-3 py-2">
                  <div className="mb-1 text-xs text-slate-500">{t("files.moveTo")}</div>
                  <SubjectSelect
                    value={f.subjectId}
                    onChange={async (v) => {
                      await save("files", { ...f, subjectId: v });
                      toast(t("common.saved"));
                    }}
                  />
                </div>
                <MenuItem
                  icon={Trash2}
                  danger
                  label={t("common.delete")}
                  onClick={async () => {
                    setMenu(false);
                    if (!confirm(t("common.confirmDelete", { name: f.name }))) return;
                    await remove("files", f.id);
                    toast(t("common.deleted"));
                  }}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function MenuItem({ icon: Icon, label, onClick, danger }: { icon: React.ComponentType<{ className?: string }>; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800 ${danger ? "text-rose-600" : "text-slate-700 dark:text-slate-200"}`}>
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
}

export default function FileList({ files }: { files: FileMeta[] }) {
  const { t } = useI18n();
  const { loaded } = useStore();
  const [textFile, setTextFile] = useState<FileMeta | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  if (!loaded) return <Spinner />;
  if (!files.length) return <Empty text={t("files.empty")} />;
  return (
    <>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {files.map((f) => (
          <FileRow key={f.id} f={f} onText={() => setTextFile(f)} onSummary={setSummary} />
        ))}
      </ul>
      <FileTextModal file={textFile} onClose={() => setTextFile(null)} />
      <Modal open={!!summary} onClose={() => setSummary(null)} title={summary?.title || ""} wide>
        {summary && <DocView item={summary} col="summaries" onDeleted={() => setSummary(null)} />}
      </Modal>
    </>
  );
}
