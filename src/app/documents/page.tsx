"use client";

import Link from "next/link";
import { useState } from "react";
import { FileText, Upload } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore, type FileMeta } from "@/context/StoreContext";
import FileList from "@/components/FileList";
import { SubjectSelect } from "@/components/files";
import { Button, Input, PageHeader } from "@/components/ui";

export default function DocumentsPage() {
  const { t } = useI18n();
  const { data } = useStore();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState<string | null>("__all");
  const files = (data.files as FileMeta[]).filter(
    (f) => (subject === "__all" || f.subjectId === subject) && (!q || f.name.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <div>
      <PageHeader
        icon={<FileText className="h-5 w-5" />}
        title={t("files.title")}
        subtitle={t("files.subtitle")}
        actions={
          <Link href="/add">
            <Button>
              <Upload className="h-4 w-4" /> {t("files.upload")}
            </Button>
          </Link>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_240px]">
        <Input placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("common.search")} />
        <SubjectSelect value={subject} onChange={setSubject} allowAll />
      </div>
      <FileList files={files} />
    </div>
  );
}
