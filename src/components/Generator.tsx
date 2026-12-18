"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/client/api";
import { LANGS, useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import type { CollectionMap, Lang } from "@/lib/types";
import { Alert, Button, Card, Input, Label, Select } from "./ui";
import { MaterialPicker, SubjectSelect } from "./files";

type Kind = "cheatsheet" | "quiz" | "flashcards";
const COL = { cheatsheet: "cheatsheets", quiz: "quizzes", flashcards: "decks" } as const;
type Result<K extends Kind> = CollectionMap[(typeof COL)[K]];

/** Shared form: topic and/or materials -> AI generates and saves a cheatsheet / quiz / deck. */
export default function Generator<K extends Kind>({
  kind,
  subjectId: fixedSubject,
  initialTopic = "",
  initialFiles = [],
  onCreated,
}: {
  kind: K;
  subjectId?: string | null;
  initialTopic?: string;
  initialFiles?: string[];
  onCreated: (item: Result<K>) => void;
}) {
  const { t, lang, aiError } = useI18n();
  const { put } = useStore();
  const [topic, setTopic] = useState(initialTopic);
  const [fileIds, setFileIds] = useState<string[]>(initialFiles);
  const [subjectId, setSubjectId] = useState<string | null>(fixedSubject ?? null);
  const [outLang, setOutLang] = useState<Lang>(lang);
  const [count, setCount] = useState(kind === "flashcards" ? 15 : 10);
  const [difficulty, setDifficulty] = useState("medium");
  const [detail, setDetail] = useState("normal");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim() && !fileIds.length) {
      setError(t("gen.needInput"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const item = await api<Result<K>>("/api/ai/generate", {
        method: "POST",
        json: { kind, lang: outLang, topic, fileIds, subjectId, count, difficulty, detail },
      });
      put(COL[kind], item as never);
      onCreated(item);
    } catch (err) {
      setError(aiError(err));
    } finally {
      setBusy(false);
    }
  };

  const submitLabel = kind === "cheatsheet" ? t("cs.create") : kind === "quiz" ? t("tests.create") : t("fc.create");

  return (
    <Card>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label>{t("gen.topic")}</Label>
          <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t("gen.topicPlaceholder")} maxLength={500} />
        </div>
        <div>
          <Label hint={t("common.optional")}>{t("gen.materials")}</Label>
          <p className="mb-2 text-xs text-slate-500">{t("gen.materialsHint")}</p>
          <MaterialPicker selected={fileIds} onChange={setFileIds} subjectId={fixedSubject ?? undefined} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {fixedSubject === undefined && (
            <div>
              <Label>{t("common.subject")}</Label>
              <SubjectSelect value={subjectId} onChange={setSubjectId} />
            </div>
          )}
          <div>
            <Label>{t("gen.language")}</Label>
            <Select value={outLang} onChange={(e) => setOutLang(e.target.value as Lang)}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </Select>
          </div>
          {kind === "cheatsheet" && (
            <div>
              <Label>{t("gen.detail")}</Label>
              <Select value={detail} onChange={(e) => setDetail(e.target.value)}>
                <option value="short">{t("gen.short")}</option>
                <option value="normal">{t("gen.normal")}</option>
                <option value="detailed">{t("gen.detailed")}</option>
              </Select>
            </div>
          )}
          {kind !== "cheatsheet" && (
            <div>
              <Label>{t("gen.count")}</Label>
              <Select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {(kind === "quiz" ? [5, 10, 15, 20] : [10, 15, 20, 30]).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </div>
          )}
          {kind === "quiz" && (
            <div>
              <Label>{t("gen.difficulty")}</Label>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="easy">{t("gen.easy")}</option>
                <option value="medium">{t("gen.medium")}</option>
                <option value="hard">{t("gen.hard")}</option>
              </Select>
            </div>
          )}
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy} size="lg">
            <Sparkles className="h-4 w-4" /> {submitLabel}
          </Button>
          {busy && <span className="text-sm text-slate-500">{t("common.generating")}</span>}
        </div>
      </form>
    </Card>
  );
}
