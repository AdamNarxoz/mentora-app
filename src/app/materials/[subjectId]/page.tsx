"use client";

import Link from "next/link";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import FileList from "@/components/FileList";
import Generator from "@/components/Generator";
import SubjectForm from "@/components/SubjectForm";
import { DropZone, useUploader } from "@/components/files";
import { DeckCard, QuizCard } from "@/components/cards";
import { Button, Card, Empty, Modal, Spinner, Tabs, useToast } from "@/components/ui";

type Tab = "files" | "cheatsheets" | "tests" | "flashcards";

export default function SubjectPage({ params }: { params: Promise<{ subjectId: string }> }) {
  const { subjectId } = use(params);
  const { t, fmtDate } = useI18n();
  const { data, loaded, remove } = useStore();
  const router = useRouter();
  const toast = useToast();
  const { upload, busy } = useUploader();
  const [tab, setTab] = useState<Tab>("files");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);

  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!loaded) return <Spinner />;
  if (!subject)
    return (
      <Empty
        text={t("materials.notFound")}
        action={
          <Link href="/materials">
            <Button variant="secondary">{t("common.back")}</Button>
          </Link>
        }
      />
    );

  const files = (data.files as FileMeta[]).filter((f) => f.subjectId === subjectId);
  const sheets = data.cheatsheets.filter((c) => c.subjectId === subjectId);
  const quizzes = data.quizzes.filter((c) => c.subjectId === subjectId);
  const decks = data.decks.filter((c) => c.subjectId === subjectId);

  const del = async () => {
    if (!confirm(t("common.confirmDelete", { name: subject.name }))) return;
    await remove("subjects", subject.id);
    toast(t("common.deleted"));
    router.push("/materials");
  };

  return (
    <div>
      <Link href="/materials" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-white">
        <ArrowLeft className="h-4 w-4" /> {t("materials.title")}
      </Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-10 w-2 rounded-full" style={{ background: subject.color }} />
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{subject.name}</h1>
            {subject.description && <p className="text-sm text-slate-500">{subject.description}</p>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" /> {t("common.edit")}
          </Button>
          <Button variant="ghost" size="sm" onClick={del} aria-label={t("common.delete")}>
            <Trash2 className="h-4 w-4 text-rose-500" />
          </Button>
        </div>
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={(v) => (setTab(v), setCreating(false))}
        tabs={[
          { id: "files", label: t("materials.files"), count: files.length },
          { id: "cheatsheets", label: t("materials.cheatsheets"), count: sheets.length },
          { id: "tests", label: t("materials.tests"), count: quizzes.length },
          { id: "flashcards", label: t("materials.flashcards"), count: decks.length },
        ]}
      />

      {tab === "files" && (
        <div className="space-y-4">
          <DropZone
            compact
            busy={busy}
            onFiles={async (list) => {
              for (const f of list) await upload(f, subjectId);
            }}
          />
          <FileList files={files} />
        </div>
      )}

      {tab !== "files" && (
        <div className="space-y-4">
          {creating ? (
            <>
              <Generator
                kind={tab === "cheatsheets" ? "cheatsheet" : tab === "tests" ? "quiz" : "flashcards"}
                subjectId={subjectId}
                initialFiles={files.filter((f) => f.extractStatus === "ready").slice(0, 3).map((f) => f.id)}
                onCreated={(item) => {
                  setCreating(false);
                  router.push(tab === "cheatsheets" ? `/cheatsheets?id=${item.id}` : tab === "tests" ? `/tests?id=${item.id}` : `/flashcards?id=${item.id}`);
                }}
              />
              <Button variant="ghost" onClick={() => setCreating(false)}>
                {t("common.cancel")}
              </Button>
            </>
          ) : (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> {tab === "cheatsheets" ? t("cs.create") : tab === "tests" ? t("tests.create") : t("fc.create")}
            </Button>
          )}
          {tab === "cheatsheets" &&
            (sheets.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sheets.map((c) => (
                  <Link key={c.id} href={`/cheatsheets?id=${c.id}`}>
                    <Card className="h-full hover:shadow-md">
                      <h3 className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{c.title}</h3>
                      <p className="mt-2 text-xs text-slate-400">{fmtDate(c.createdAt)}</p>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <Empty text={t("cs.empty")} />
            ))}
          {tab === "tests" &&
            (quizzes.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {quizzes.map((q) => (
                  <QuizCard key={q.id} quiz={q} onPlay={() => router.push(`/tests?id=${q.id}`)} />
                ))}
              </div>
            ) : (
              <Empty text={t("tests.empty")} />
            ))}
          {tab === "flashcards" &&
            (decks.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {decks.map((d) => (
                  <DeckCard key={d.id} deck={d} onStudy={() => router.push(`/flashcards?id=${d.id}`)} />
                ))}
              </div>
            ) : (
              <Empty text={t("fc.empty")} />
            ))}
        </div>
      )}

      <Modal open={editing} onClose={() => setEditing(false)} title={t("common.edit")}>
        <SubjectForm initial={subject} onDone={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
