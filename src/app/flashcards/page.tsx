"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Layers, PenLine, Plus } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import Generator from "@/components/Generator";
import { DeckStudy, ManualDeckEditor } from "@/components/learning";
import { DeckCard } from "@/components/cards";
import { Button, Empty, PageHeader, Spinner } from "@/components/ui";

function FlashcardsInner() {
  const { t } = useI18n();
  const { data, loaded } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const studyId = sp.get("id");
  const [mode, setMode] = useState<"none" | "ai" | "manual">(sp.get("topic") || sp.get("file") || sp.get("new") ? "ai" : "none");
  useEffect(() => {
    if (studyId) setMode("none");
  }, [studyId]);
  const studying = studyId ? data.decks.find((d) => d.id === studyId) : null;
  if (studying) return <DeckStudy key={studying.id} deck={studying} onExit={() => router.push("/flashcards")} />;

  return (
    <div>
      <PageHeader
        icon={<Layers className="h-5 w-5" />}
        title={t("fc.title")}
        subtitle={t("fc.subtitle")}
        actions={
          mode === "none" && (
            <>
              <Button onClick={() => setMode("ai")}>
                <Plus className="h-4 w-4" /> {t("fc.new")}
              </Button>
              <Button variant="secondary" onClick={() => setMode("manual")}>
                <PenLine className="h-4 w-4" /> {t("fc.manual")}
              </Button>
            </>
          )
        }
      />
      {mode !== "none" && (
        <div className="mb-8">
          {mode === "ai" ? (
            <Generator
              kind="flashcards"
              initialTopic={sp.get("topic") || ""}
              initialFiles={sp.get("file") ? [sp.get("file")!] : []}
              onCreated={(d) => {
                setMode("none");
                router.push(`/flashcards?id=${d.id}`);
              }}
            />
          ) : (
            <ManualDeckEditor onCreated={() => setMode("none")} />
          )}
          <Button variant="ghost" className="mt-2" onClick={() => setMode("none")}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("fc.list")}</h2>
      {!loaded ? (
        <Spinner />
      ) : data.decks.length === 0 ? (
        <Empty icon={<Layers className="h-10 w-10" />} text={t("fc.empty")} action={mode === "none" && <Button onClick={() => setMode("ai")}>{t("fc.create")}</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.decks.map((d) => (
            <DeckCard key={d.id} deck={d} onStudy={() => router.push(`/flashcards?id=${d.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function FlashcardsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <FlashcardsInner />
    </Suspense>
  );
}
