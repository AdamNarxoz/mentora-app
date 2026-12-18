"use client";

import { CheckCircle2, Info, Lightbulb, ShieldCheck } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { Card, PageHeader } from "@/components/ui";
import type { DictKey } from "@/lib/i18n/ru";

export default function InfoPage() {
  const { t } = useI18n();
  const features: DictKey[] = ["info.f1", "info.f2", "info.f3", "info.f4", "info.f5"];
  const tips: DictKey[] = ["info.tip1", "info.tip2", "info.tip3"];
  return (
    <div className="max-w-3xl">
      <PageHeader icon={<Info className="h-5 w-5" />} title={t("info.title")} subtitle={t("info.subtitle")} />
      <div className="space-y-4">
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("info.features")}</h2>
          <ul className="space-y-2">
            {features.map((k) => (
              <li key={k} className="flex gap-2 text-sm text-slate-700 dark:text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {t(k)}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <ShieldCheck className="h-4 w-4 text-indigo-500" /> {t("info.privacy")}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{t("info.privacyText")}</p>
        </Card>
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <Lightbulb className="h-4 w-4 text-amber-500" /> {t("info.tips")}
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700 dark:text-slate-300">
            {tips.map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
          </ul>
        </Card>
        <p className="text-center text-xs text-slate-400">Mentora AI v3.0</p>
      </div>
    </div>
  );
}
