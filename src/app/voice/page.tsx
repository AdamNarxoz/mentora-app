"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Mic, Send, Square, User, VolumeX } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { streamChat } from "@/lib/client/chat";
import { createRecognition, speak, speechSupported, stopSpeaking } from "@/lib/client/speech";
import Markdown from "@/components/Markdown";
import { Alert, Button, Card, Input, PageHeader, cx } from "@/components/ui";
import type { ChatMessage } from "@/lib/types";

export default function VoicePage() {
  const { t, lang, aiError } = useI18n();
  const [supported, setSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const recRef = useRef<ReturnType<typeof createRecognition>>(null);
  const msgsRef = useRef<ChatMessage[]>([]);
  msgsRef.current = messages;

  useEffect(() => {
    setSupported(speechSupported());
    return () => {
      recRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setError("");
    const history = [...msgsRef.current, { role: "user" as const, text: q.trim(), ts: Date.now() }];
    setMessages([...history, { role: "model", text: "", ts: Date.now() }]);
    setBusy(true);
    try {
      const answer = await streamChat(history, lang, [], (full) => setMessages([...history, { role: "model", text: full, ts: Date.now() }]));
      setMessages([...history, { role: "model", text: answer, ts: Date.now() }]);
      if (autoSpeak) {
        setSpeaking(true);
        speak(answer, lang, () => setSpeaking(false));
      }
    } catch (e) {
      setError(aiError(e));
      setMessages(history);
    } finally {
      setBusy(false);
    }
  };

  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    const rec = createRecognition(lang);
    if (!rec) return setSupported(false);
    recRef.current = rec;
    let finalText = "";
    rec.onresult = (e) => {
      let txt = "";
      for (const r of Array.from(e.results)) {
        txt += r[0].transcript;
        if (r.isFinal) finalText = txt;
      }
      setInterim(txt);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setError(t("voice.micDenied"));
    };
    rec.onend = () => {
      setListening(false);
      const q = finalText || "";
      setInterim("");
      if (q.trim()) ask(q);
    };
    setListening(true);
    rec.start();
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={<Mic className="h-5 w-5" />} title={t("voice.title")} subtitle={t("voice.subtitle")} />
      <Card className="mb-4 flex flex-col items-center py-8">
        {supported ? (
          <>
            <button
              onClick={toggle}
              disabled={busy}
              className={cx(
                "flex h-28 w-28 items-center justify-center rounded-full text-white shadow-lg transition-all disabled:opacity-50",
                listening ? "scale-110 animate-pulse bg-rose-500" : "bg-gradient-to-br from-indigo-500 to-violet-600 hover:scale-105",
              )}
              aria-label={listening ? t("voice.stop") : t("voice.start")}
            >
              {listening ? <Square className="h-10 w-10" /> : <Mic className="h-12 w-12" />}
            </button>
            <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-300">{listening ? t("assistant.listening") : t("voice.start")}</p>
            {interim && <p className="mt-2 max-w-lg text-center text-slate-800 dark:text-slate-100">“{interim}”</p>}
          </>
        ) : (
          <Alert kind="warning">{t("voice.unsupported")}</Alert>
        )}
        <div className="mt-5 flex items-center gap-4 text-sm">
          <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <input type="checkbox" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
            {t("voice.autoSpeak")}
          </label>
          {speaking && (
            <Button size="sm" variant="secondary" onClick={() => (stopSpeaking(), setSpeaking(false))}>
              <VolumeX className="h-4 w-4" /> {t("voice.stopSpeaking")}
            </Button>
          )}
        </div>
      </Card>
      <form
        className="mb-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(typed);
          setTyped("");
        }}
      >
        <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={t("voice.typeInstead")} aria-label={t("voice.typeInstead")} />
        <Button type="submit" disabled={!typed.trim() || busy} aria-label={t("assistant.send")}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="space-y-3">
        {messages.map((m, i) => (
          <div key={i} className="flex gap-3">
            <div className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", m.role === "user" ? "bg-slate-200 dark:bg-slate-700" : "bg-indigo-600 text-white")}>
              {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
              {m.role === "user" ? <p className="text-[15px]">{m.text}</p> : m.text ? <Markdown text={m.text} /> : <span className="text-sm text-slate-500">{t("assistant.thinking")}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
