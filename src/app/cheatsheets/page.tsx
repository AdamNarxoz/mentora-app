"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Plus, ScrollText } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import Generator from "@/components/Generator";
import { DocView } from "@/components/learning";
import { Button, Card, Empty, Input, PageHeader, Spinner } from "@/components/ui";

function CheatsheetsInner() {
  const { t, fmtDate } = useI18n();
  const { data, loaded } = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const openId = sp.get("id");
  const [creating, setCreating] = useState(Boolean(sp.get("topic") || sp.get("file") || sp.get("new")));
  const [q, setQ] = useState("");
  useEffect(() => {
    if (openId) setCreating(false);
  }, [openId]);

  const open = openId ? data.cheatsheets.find((c) => c.id === openId) : null;
  const subjectName = (id: string | null) => data.subjects.find((s) => s.id === id)?.name;
  const list = data.cheatsheets.filter((c) => !q || (c.title + c.topic).toLowerCase().includes(q.toLowerCase()));

  if (open)
    return (
      <div>
        <Button variant="ghost" className="mb-4 no-print" onClick={() => router.push("/cheatsheets")}>
          <ArrowLeft className="h-4 w-4" /> {t("common.back")}
        </Button>
        <DocView item={open} col="cheatsheets" onDeleted={() => router.push("/cheatsheets")} />
      </div>
    );

  return (
    <div>
      <PageHeader
        icon={<ScrollText className="h-5 w-5" />}
        title={t("cs.title")}
        subtitle={t("cs.subtitle")}
        actions={
          !creating && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> {t("cs.new")}
            </Button>
          )
        }
      />
      {creating && (
        <div className="mb-8">
          <Generator
            kind="cheatsheet"
            initialTopic={sp.get("topic") || ""}
            initialFiles={sp.get("file") ? [sp.get("file")!] : []}
            onCreated={(item) => {
              setCreating(false);
              router.push(`/cheatsheets?id=${item.id}`);
            }}
          />
          <Button variant="ghost" className="mt-2" onClick={() => setCreating(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-900 dark:text-white">{t("cs.list")}</h2>
        {data.cheatsheets.length > 3 && <Input className="max-w-xs" placeholder={t("common.search")} value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>
      {!loaded ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty icon={<ScrollText className="h-10 w-10" />} text={t("cs.empty")} action={!creating && <Button onClick={() => setCreating(true)}>{t("cs.create")}</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => (
            <button key={c.id} onClick={() => router.push(`/cheatsheets?id=${c.id}`)} className="text-left">
              <Card className="h-full transition-shadow hover:shadow-md">
                <h3 className="line-clamp-2 font-semibold text-slate-900 dark:text-white">{c.title}</h3>
                <p className="mt-2 line-clamp-3 text-sm text-slate-500">{c.content.replace(/[#*|>`-]/g, " ").slice(0, 200)}</p>
                <p className="mt-3 text-xs text-slate-400">
                  {fmtDate(c.createdAt)} {subjectName(c.subjectId) ? `· ${subjectName(c.subjectId)}` : ""}
                </p>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function CheatsheetsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <CheatsheetsInner />
    </Suspense>
  );
}
