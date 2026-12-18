"use client";

import { useState } from "react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import type { Subject } from "@/lib/types";
import { Button, Input, Label, SUBJECT_COLORS, Textarea, cx, useToast } from "./ui";

export default function SubjectForm({ initial, onDone }: { initial?: Subject; onDone: (s: Subject) => void }) {
  const { t } = useI18n();
  const { save } = useStore();
  const toast = useToast();
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [color, setColor] = useState(initial?.color || SUBJECT_COLORS[0]);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        try {
          const s = await save("subjects", { ...(initial || {}), name: name.trim(), description: description.trim(), color });
          toast(t("common.saved"));
          onDone(s);
        } catch {
          toast(t("common.error"), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <Label>{t("materials.name")}</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("materials.namePlaceholder")} autoFocus maxLength={80} />
      </div>
      <div>
        <Label hint={t("common.optional")}>{t("materials.description")}</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={300} />
      </div>
      <div>
        <Label>{t("materials.color")}</Label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_COLORS.map((c) => (
            <button type="button" key={c} onClick={() => setColor(c)} className={cx("h-8 w-8 rounded-full border-2", color === c ? "border-slate-900 dark:border-white" : "border-transparent")} style={{ background: c }} aria-label={c} />
          ))}
        </div>
      </div>
      <Button type="submit" loading={busy} disabled={!name.trim()} className="w-full">
        {t("common.save")}
      </Button>
    </form>
  );
}

