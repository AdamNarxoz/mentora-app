import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { I18nProvider } from "@/context/I18nContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/components/ui";
import AppShell from "@/components/AppShell";
import type { Lang } from "@/lib/types";

export const metadata: Metadata = {
  title: "Mentora AI",
  description: "AI study assistant: chat, cheat sheets, tests, flashcards — RU / KZ / EN",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

const themeScript = `try{var m=localStorage.getItem('mentora_theme')||'system';if(m==='dark'||(m==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = (await cookies()).get("mentora_lang")?.value;
  const lang: Lang = c === "kz" || c === "en" ? c : "ru";
  return (
    <html lang={lang === "kz" ? "kk" : lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <I18nProvider initialLang={lang}>
            <ToastProvider>
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
