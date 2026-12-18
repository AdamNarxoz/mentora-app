"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ListChecks, Plus } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import Generator from "@/components/Generator";
import { QuizPlayer } from "@/components/learning";
import { QuizCard } from "@/components/cards";
import { Button, Empty, PageHeader, Spinner } from "@/components/ui";

function TestsInner() {
  const { t } = useI18n();
  const { data, loaded } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const playId = sp.get("id");
  const [creating, setCreating] = useState(Boolean(sp.get("topic") || sp.get("file") || sp.get("new")));
  useEffect(() => {
    if (playId) setCreating(false);
  }, [playId]);
  const playing = playId ? data.quizzes.find((q) => q.id === playId) : null;

  if (playing) return <QuizPlayer key={playing.id} quiz={playing} onExit={() => router.push("/tests")} />;

  return (
    <div>
      <PageHeader
        icon={<ListChecks className="h-5 w-5" />}
        title={t("tests.title")}
        subtitle={t("tests.subtitle")}
        actions={
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> {t("tests.new")}
            </Button>
          )
        }
      />
      {creating && (
        <div className="mb-8">
          <Generator
            kind="quiz"
            initialTopic={sp.get("topic") || ""}
            initialFiles={sp.get("file") ? [sp.get("file")!] : []}
            onCreated={(item) => {
              setCreating(false);
              router.push(`/tests?id=${item.id}`);
            }}
          />
          <Button variant="ghost" className="mt-2" onClick={() => setCreating(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("tests.list")}</h2>
      {!loaded ? (
        <Spinner />
      ) : data.quizzes.length === 0 ? (
        <Empty icon={<ListChecks className="h-10 w-10" />} text={t("tests.empty")} action={!creating && <Button onClick={() => setCreating(true)}>{t("tests.create")}</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.quizzes.map((q) => (
            <QuizCard key={q.id} quiz={q} onPlay={() => router.push(`/tests?id=${q.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function TestsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <TestsInner />
    </Suspense>
  );
}
