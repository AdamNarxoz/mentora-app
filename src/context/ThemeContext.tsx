"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";
const Ctx = createContext<{ mode: ThemeMode; setMode: (m: ThemeMode) => void; dark: boolean } | null>(null);

function apply(mode: ThemeMode) {
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  return dark;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = (localStorage.getItem("mentora_theme") as ThemeMode) || "system";
    setModeState(saved);
    setDark(apply(saved));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setDark(apply((localStorage.getItem("mentora_theme") as ThemeMode) || "system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    localStorage.setItem("mentora_theme", m);
    setModeState(m);
    setDark(apply(m));
  }, []);

  return <Ctx.Provider value={{ mode, setMode, dark }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTheme outside provider");
  return v;
}
