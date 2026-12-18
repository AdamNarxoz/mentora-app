"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Upload } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import FileList from "@/components/FileList";
import { DropZone, SubjectSelect, useUploader } from "@/components/files";
import { Card, Label, PageHeader, Spinner } from "@/components/ui";

function AddInner() {
  const { t } = useI18n();
  const { data } = useStore();
  const sp = useSearchParams();
  const [subjectId, setSubjectId] = useState<string | null>(sp.get("subject"));
  const { upload, busy } = useUploader();
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const onFiles = async (files: File[]) => {
    for (const f of files) {
      const item = await upload(f, subjectId);
      if (item) setSessionIds((ids) => [item.id, ...ids]);
    }
  };
  const uploaded = (data.files as FileMeta[]).filter((f) => sessionIds.includes(f.id));
  return (
    <div>
      <PageHeader icon={<Upload className="h-5 w-5" />} title={t("nav.add")} subtitle={t("files.dropHere")} />
      <Card className="mb-6 space-y-4">
        <div className="max-w-sm">
          <Label>{t("files.selectSubject")}</Label>
          <SubjectSelect value={subjectId} onChange={setSubjectId} />
        </div>
        <DropZone onFiles={onFiles} busy={busy} />
      </Card>
      {uploaded.length > 0 && <FileList files={uploaded} />}
    </div>
  );
}

export default function AddPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AddInner />
    </Suspense>
  );
}
