"use client";

import Link from "next/link";
import { useState } from "react";
import { FolderOpen, Plus } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { Button, Card, Empty, Modal, PageHeader, Spinner } from "@/components/ui";
import SubjectForm from "@/components/SubjectForm";

export default function MaterialsPage() {
  const { t } = useI18n();
  const { data, loaded } = useStore();
  const [open, setOpen] = useState(false);
  const count = (id: string) => ({
    files: data.files.filter((f) => f.subjectId === id).length,
    sheets: data.cheatsheets.filter((f) => f.subjectId === id).length,
    tests: data.quizzes.filter((f) => f.subjectId === id).length,
  });
  return (
    <div>
      <PageHeader
        icon={<FolderOpen className="h-5 w-5" />}
        title={t("materials.title")}
        subtitle={t("materials.subtitle")}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> {t("materials.new")}
          </Button>
        }
      />
      {!loaded ? (
        <Spinner />
      ) : data.subjects.length === 0 ? (
        <Empty icon={<FolderOpen className="h-10 w-10" />} text={t("materials.empty")} action={<Button onClick={() => setOpen(true)}>{t("materials.new")}</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.subjects
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((s) => (
              <Link key={s.id} href={`/materials/${s.id}`}>
                <Card className="h-full border-l-4 transition-shadow hover:shadow-md" style={{ borderLeftColor: s.color }}>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{s.name}</h3>
                  {s.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{s.description}</p>}
                  <p className="mt-3 text-xs text-slate-400">{t("materials.counts", count(s.id))}</p>
                </Card>
              </Link>
            ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={t("materials.new")}>
        <SubjectForm onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}
