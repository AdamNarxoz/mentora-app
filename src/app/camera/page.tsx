"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Camera, ImagePlus, ScrollText, Sparkles } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import { api } from "@/lib/client/api";
import { SubjectSelect, useUploader } from "@/components/files";
import { Button, Card, Label, PageHeader, Spinner, Textarea, useToast } from "@/components/ui";

export default function CameraPage() {
  const { t } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const { data } = useStore();
  const { upload, busy } = useUploader();
  const camRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [saved, setSaved] = useState<FileMeta | null>(null);
  const [text, setText] = useState("");

  const choose = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setSaved(null);
    setText("");
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f));
  };

  const runOcr = async () => {
    if (!file) return;
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/heic" ? "heic" : "jpg";
    const named = /\.(png|jpe?g|webp|heic)$/i.test(file.name) ? file : new File([file], `photo-${Date.now()}.${ext}`, { type: file.type || "image/jpeg" });
    const item = await upload(named, subjectId);
    if (!item) return;
    setSaved(item);
    if (item.extractStatus === "ready") {
      const r = await api<{ text: string }>(`/api/files/${item.id}/text`).catch(() => ({ text: "" }));
      setText(r.text);
      toast(t("camera.saved"));
    }
  };

  const current = saved ? (data.files as FileMeta[]).find((f) => f.id === saved.id) || saved : null;

  return (
    <div>
      <PageHeader icon={<Camera className="h-5 w-5" />} title={t("camera.title")} subtitle={t("camera.subtitle")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => camRef.current?.click()}>
              <Camera className="h-4 w-4" /> {t("camera.take")}
            </Button>
            <Button variant="secondary" onClick={() => pickRef.current?.click()}>
              <ImagePlus className="h-4 w-4" /> {t("camera.choose")}
            </Button>
            <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
            <input ref={pickRef} type="file" accept="image/*" className="hidden" onChange={(e) => (choose(e.target.files?.[0]), (e.target.value = ""))} />
          </div>
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="max-h-96 w-full rounded-xl border border-slate-200 object-contain dark:border-slate-700" />
          )}
          {file && (
            <>
              <div className="max-w-xs">
                <Label>{t("common.subject")}</Label>
                <SubjectSelect value={subjectId} onChange={setSubjectId} />
              </div>
              <Button onClick={runOcr} loading={!!busy} disabled={!!saved}>
                <Sparkles className="h-4 w-4" /> {t("camera.recognize")}
              </Button>
            </>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("camera.result")}</h2>
          {busy ? (
            <Spinner text={busy} />
          ) : text ? (
            <>
              <Textarea value={text} readOnly rows={14} />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => router.push(`/assistant?file=${current!.id}`)}>
                  <Bot className="h-4 w-4" /> {t("camera.useInAssistant")}
                </Button>
                <Button variant="secondary" onClick={() => router.push(`/cheatsheets?file=${current!.id}`)}>
                  <ScrollText className="h-4 w-4" /> {t("camera.makeCheatsheet")}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">{current && current.extractStatus !== "ready" ? t("files.status.failed") : t("common.empty")}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
