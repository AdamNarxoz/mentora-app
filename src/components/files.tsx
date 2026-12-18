"use client";

import { useCallback, useRef, useState } from "react";
import { Check, FileImage, FileSpreadsheet, FileText, Presentation, UploadCloud } from "lucide-react";
import { api, ApiError, formatBytes } from "@/lib/client/api";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import { Badge, Modal, Select, Spinner, cx, useToast } from "./ui";
import Markdown from "./Markdown";

export function fileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (["png", "jpg", "jpeg", "webp", "heic"].includes(ext)) return FileImage;
  if (["xlsx", "xls", "csv"].includes(ext)) return FileSpreadsheet;
  if (["pptx"].includes(ext)) return Presentation;
  return FileText;
}

/** Upload + automatic AI text recognition for PDFs/images. */
export function useUploader() {
  const { t, aiError } = useI18n();
  const { put, status } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const max = status?.maxUploadBytes ?? 4.5 * 1024 * 1024;

  const recognize = useCallback(
    async (id: string) => {
      try {
        const updated = await api<FileMeta>(`/api/files/${id}/text`, { method: "POST" });
        put("files", updated);
        return updated;
      } catch (e) {
        toast(aiError(e), "error");
        return null;
      }
    },
    [put, toast, aiError],
  );

  const upload = useCallback(
    async (file: File, subjectId: string | null): Promise<FileMeta | null> => {
      if (file.size > max) {
        toast(t("files.err.too_large", { name: file.name, size: formatBytes(max) }), "error");
        return null;
      }
      setBusy(t("files.uploading", { name: file.name }));
      try {
        const fd = new FormData();
        fd.append("file", file);
        if (subjectId) fd.append("subjectId", subjectId);
        let item = await api<FileMeta>("/api/files", { method: "POST", body: fd });
        put("files", item);
        if (item.extractStatus === "pending" && status?.aiConfigured !== false) {
          setBusy(t("files.recognizing"));
          item = (await recognize(item.id)) || item;
        }
        toast(t("files.uploaded", { name: file.name }));
        return item;
      } catch (e) {
        const code = e instanceof ApiError ? e.code : "";
        const key = code === "too_large" ? "files.err.too_large" : code === "bad_type" ? "files.err.bad_type" : code === "empty_file" ? "files.err.empty_file" : "files.err.generic";
        toast(e instanceof ApiError && e.status === 413 ? t("files.err.too_large", { name: file.name, size: formatBytes(max) }) : t(key, { name: file.name, size: formatBytes(max) }), "error");
        return null;
      } finally {
        setBusy(null);
      }
    },
    [max, put, recognize, status, t, toast],
  );

  return { upload, recognize, busy, max };
}

export const ACCEPT = ".pdf,.docx,.pptx,.xlsx,.xls,.txt,.md,.csv,.json,.html,.png,.jpg,.jpeg,.webp,.heic";

export function DropZone({ onFiles, busy, compact }: { onFiles: (files: File[]) => void; busy?: string | null; compact?: boolean }) {
  const { t } = useI18n();
  const { status } = useStore();
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!busy) onFiles(Array.from(e.dataTransfer.files));
      }}
      onClick={() => !busy && ref.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && ref.current?.click()}
      className={cx(
        "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-colors",
        compact ? "px-4 py-5" : "px-6 py-10",
        over ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-500/10" : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50",
      )}
    >
      <input
        ref={ref}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      {busy ? (
        <Spinner text={busy} />
      ) : (
        <>
          <UploadCloud className={cx("mb-2 text-indigo-500", compact ? "h-6 w-6" : "h-10 w-10")} />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t("files.dropHere")}</p>
          <p className="mt-1 text-xs text-slate-500">{t("files.supported", { size: formatBytes(status?.maxUploadBytes ?? 4.5 * 1024 * 1024) })}</p>
        </>
      )}
    </div>
  );
}

export function SubjectSelect({ value, onChange, allowAll, id }: { value: string | null; onChange: (v: string | null) => void; allowAll?: boolean; id?: string }) {
  const { t } = useI18n();
  const { data } = useStore();
  return (
    <Select id={id} value={value ?? (allowAll ? "__all" : "")} onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}>
      {allowAll && <option value="__all">{t("common.all")}</option>}
      <option value="">{t("common.none")}</option>
      {data.subjects.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </Select>
  );
}

export function StatusBadge({ f }: { f: FileMeta }) {
  const { t } = useI18n();
  const color = f.extractStatus === "ready" ? "green" : f.extractStatus === "pending" ? "amber" : f.extractStatus === "failed" ? "red" : "slate";
  return <Badge color={color}>{t(`files.status.${f.extractStatus || "none"}`)}</Badge>;
}

/** Multi-select list of uploaded files with inline upload. */
export function MaterialPicker({ selected, onChange, subjectId, max = 5 }: { selected: string[]; onChange: (ids: string[]) => void; subjectId?: string | null; max?: number }) {
  const { t } = useI18n();
  const { data } = useStore();
  const { upload, busy } = useUploader();
  const files = (data.files as FileMeta[]).filter((f) => !subjectId || f.subjectId === subjectId || selected.includes(f.id));
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : selected.length >= max ? selected : [...selected, id]);
  const onFiles = async (list: File[]) => {
    const ids = [...selected];
    for (const f of list) {
      const item = await upload(f, subjectId ?? null);
      if (item && ids.length < max) ids.push(item.id);
    }
    onChange(ids);
  };
  return (
    <div className="space-y-2">
      {files.length > 0 ? (
        <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-1.5 dark:border-slate-700">
          {files.map((f) => {
            const Icon = fileIcon(f.name);
            const on = selected.includes(f.id);
            return (
              <button
                type="button"
                key={f.id}
                onClick={() => toggle(f.id)}
                className={cx(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  on ? "bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200" : "hover:bg-slate-50 dark:hover:bg-slate-800",
                )}
              >
                <span className={cx("flex h-4 w-4 shrink-0 items-center justify-center rounded border", on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 dark:border-slate-600")}>
                  {on && <Check className="h-3 w-3" />}
                </span>
                <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <StatusBadge f={f} />
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-slate-500">{t("gen.noFiles")}</p>
      )}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>{t("gen.selected", { n: selected.length })}</span>
      </div>
      <DropZone onFiles={onFiles} busy={busy} compact />
    </div>
  );
}

export function FileTextModal({ file, onClose }: { file: FileMeta | null; onClose: () => void }) {
  const { t } = useI18n();
  const [text, setText] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  if (file && loadedFor !== file.id) {
    setLoadedFor(file.id);
    setText(null);
    api<{ text: string }>(`/api/files/${file.id}/text`)
      .then((r) => setText(r.text))
      .catch(() => setText(""));
  }
  return (
    <Modal open={!!file} onClose={onClose} title={file?.name || ""} wide>
      {text === null ? (
        <Spinner />
      ) : text ? (
        <>
          <p className="mb-2 text-xs text-slate-500">{t("files.chars", { n: text.length.toLocaleString() })}</p>
          <div className="max-h-[65vh] overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
            {/\|.*\|/.test(text) ? <Markdown text={text} /> : text}
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-500">{t("files.noText")}</p>
      )}
    </Modal>
  );
}
