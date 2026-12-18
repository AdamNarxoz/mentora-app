"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import ru, { type DictKey } from "@/lib/i18n/ru";
import kz from "@/lib/i18n/kz";
import en from "@/lib/i18n/en";
import type { Lang } from "@/lib/types";
import { ApiError } from "@/lib/client/api";

const DICTS = { ru, kz, en };
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: "kz", label: "Қазақша", short: "ҚАЗ" },
  { code: "ru", label: "Русский", short: "РУС" },
  { code: "en", label: "English", short: "ENG" },
];
export const LOCALES: Record<Lang, string> = { ru: "ru-RU", kz: "kk-KZ", en: "en-US" };

export type TFn = (key: DictKey, vars?: Record<string, string | number>) => string;

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  locale: string;
  fmtDate: (d: number | string | Date, opts?: Intl.DateTimeFormatOptions) => string;
  aiError: (e: unknown) => string;
}

const Ctx = createContext<I18nValue | null>(null);

// Browsers render kk-KZ dates inconsistently ("М12 19"), so Kazakh dates are formatted manually.
const KZ_MONTHS = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."];
function fmtKz(d: Date, opts?: Intl.DateTimeFormatOptions) {
  if (isNaN(d.getTime())) return "";
  const o = opts ?? { day: "numeric", month: "short", year: "numeric" };
  const parts: string[] = [];
  if (o.year) parts.push(`${d.getFullYear()} ж.`);
  if (o.day) parts.push(String(d.getDate()));
  if (o.month) parts.push(KZ_MONTHS[d.getMonth()]);
  return parts.join(" ");
}

export function I18nProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem("mentora_lang", l);
    } catch {}
    document.cookie = `mentora_lang=${l}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "kz" ? "kk" : lang;
  }, [lang]);

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[lang];
    const t: TFn = (key, vars) => {
      let s: string = dict[key] ?? ru[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
      return s;
    };
    const locale = LOCALES[lang];
    return {
      lang,
      setLang,
      t,
      locale,
      fmtDate: (d, opts) => {
        if (lang === "kz") return fmtKz(new Date(d), opts);
        try {
          return new Date(d).toLocaleDateString(locale, opts ?? { day: "numeric", month: "short", year: "numeric" });
        } catch {
          return String(d);
        }
      },
      aiError: (e) => {
        const code = e instanceof ApiError ? e.code : "unknown";
        const key = `ai.err.${code}` as DictKey;
        return key in dict ? t(key) : t("ai.err.unknown");
      },
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n outside provider");
  return v;
}
