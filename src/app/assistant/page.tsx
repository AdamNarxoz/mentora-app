"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, Copy, History, Mic, MicOff, Paperclip, Plus, Send, Square, Trash2, User, Volume2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { streamChat } from "@/lib/client/chat";
import { createRecognition, speak, speechSupported, stopSpeaking } from "@/lib/client/speech";
import { uid } from "@/lib/client/api";
import Markdown from "@/components/Markdown";
import { MaterialPicker } from "@/components/files";
import { Alert, Button, Modal, Spinner, Textarea, cx, useToast } from "@/components/ui";
import type { Chat, ChatMessage } from "@/lib/types";

function AssistantInner() {
  const { t, lang, aiError, fmtDate } = useI18n();
  const { data, save, remove, loaded } = useStore();
  const toast = useToast();
  const router = useRouter();
  const sp = useSearchParams();

  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fileIds, setFileIds] = useState<string[]>(() => (sp.get("file") ? [sp.get("file")!] : []));
  const [showFiles, setShowFiles] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [listening, setListening] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recRef = useRef<ReturnType<typeof createRecognition>>(null);
  const autoSent = useRef(false);
  const [canSpeech, setCanSpeech] = useState(false);
  useEffect(() => setCanSpeech(speechSupported()), []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const send = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q || busy) return;
      setError("");
      setInput("");
      const userMsg: ChatMessage = { role: "user", text: q, ts: Date.now() };
      const history = [...messages, userMsg];
      setMessages([...history, { role: "model", text: "", ts: Date.now() }]);
      setBusy(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let answer = "";
      try {
        answer = await streamChat(history, lang, fileIds, (full) => {
          answer = full;
          setMessages([...history, { role: "model", text: full, ts: Date.now() }]);
        }, ctrl.signal);
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setError(aiError(e));
          if (!answer) {
            setMessages(history);
            setInput(q);
          }
        }
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
      if (answer.trim()) {
        const final: ChatMessage[] = [...history, { role: "model", text: answer, ts: Date.now() }];
        setMessages(final);
        const id = chatId || uid();
        if (!chatId) setChatId(id);
        const existing = data.chats.find((c) => c.id === id);
        save("chats", {
          id,
          createdAt: existing?.createdAt,
          title: existing?.title || q.slice(0, 60),
          messages: final.slice(-60),
          subjectId: null,
        }).catch(() => undefined);
      }
    },
    [busy, messages, lang, fileIds, aiError, chatId, data.chats, save],
  );

  // ?q=... from the home page: send once.
  useEffect(() => {
    const q = sp.get("q");
    if (q && !autoSent.current && loaded) {
      autoSent.current = true;
      router.replace("/assistant");
      send(q);
    }
  }, [sp, loaded, send, router]);

  const openChat = (c: Chat) => {
    abortRef.current?.abort();
    setChatId(c.id);
    setMessages(c.messages || []);
    setError("");
    setShowHistory(false);
  };
  const newChat = () => {
    abortRef.current?.abort();
    setChatId(null);
    setMessages([]);
    setError("");
    setShowHistory(false);
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = createRecognition(lang);
    if (!rec) {
      toast(t("voice.unsupported"), "error");
      return;
    }
    recRef.current = rec;
    const base = input ? input + " " : "";
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join("");
      setInput(base + text);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") toast(t("voice.micDenied"), "error");
    };
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  useEffect(() => () => {
    abortRef.current?.abort();
    stopSpeaking();
  }, []);

  const examples = [t("assistant.example1"), t("assistant.example2"), t("assistant.example3"), t("assistant.example4")];

  const historyList = (
    <div className="space-y-1">
      {data.chats.length === 0 && <p className="px-2 text-sm text-slate-500">{t("assistant.noHistory")}</p>}
      {data.chats.map((c) => (
        <div key={c.id} className={cx("group flex items-center gap-1 rounded-lg", c.id === chatId ? "bg-indigo-50 dark:bg-indigo-500/15" : "hover:bg-slate-100 dark:hover:bg-slate-800")}>
          <button onClick={() => openChat(c)} className="min-w-0 flex-1 px-2.5 py-2 text-left">
            <div className="truncate text-sm text-slate-800 dark:text-slate-200">{c.title}</div>
            <div className="text-xs text-slate-400">{fmtDate(c.updatedAt)}</div>
          </button>
          <button
            onClick={async () => {
              if (!confirm(t("common.confirmDelete", { name: c.title }))) return;
              await remove("chats", c.id);
              if (c.id === chatId) newChat();
            }}
            className="p-2 text-slate-400 opacity-0 hover:text-rose-500 group-hover:opacity-100"
            aria-label={t("assistant.deleteChat")}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex gap-6">
      <aside className="hidden w-60 shrink-0 xl:block">
        <Button className="mb-3 w-full" variant="secondary" onClick={newChat}>
          <Plus className="h-4 w-4" /> {t("assistant.newChat")}
        </Button>
        <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{t("assistant.history")}</div>
        <div className="max-h-[calc(100vh-14rem)] overflow-y-auto">{historyList}</div>
      </aside>

      <div className="flex min-h-[calc(100vh-9rem)] min-w-0 flex-1 flex-col">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white">
              <Bot className="h-6 w-6 text-indigo-600" /> {t("assistant.title")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{t("assistant.subtitle")}</p>
          </div>
          <div className="flex gap-2 xl:hidden">
            <Button size="sm" variant="secondary" onClick={() => setShowHistory(true)}>
              <History className="h-4 w-4" /> {t("assistant.history")}
            </Button>
            <Button size="sm" variant="secondary" onClick={newChat}>
              <Plus className="h-4 w-4" /> {t("assistant.newChat")}
            </Button>
          </div>
        </div>

        <div className="flex-1 space-y-4 pb-4">
          {messages.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <p className="mb-3 text-sm text-slate-500">{t("assistant.empty")}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {examples.map((ex) => (
                  <button key={ex} onClick={() => send(ex)} className="rounded-xl border border-slate-200 px-4 py-3 text-left text-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-indigo-500/10">
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={cx("flex gap-3", m.role === "user" && "flex-row-reverse")}>
              <div className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", m.role === "user" ? "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-200" : "bg-gradient-to-br from-indigo-500 to-violet-600 text-white")}>
                {m.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>
              <div className={cx("max-w-[85%] rounded-2xl px-4 py-3", m.role === "user" ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900")}>
                {m.role === "user" ? (
                  <p className="whitespace-pre-wrap text-[15px]">{m.text}</p>
                ) : m.text ? (
                  <>
                    <Markdown text={m.text} />
                    {!(busy && i === messages.length - 1) && (
                      <div className="mt-2 flex gap-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                        <button onClick={() => navigator.clipboard.writeText(m.text).then(() => toast(t("common.copied")))} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800" aria-label={t("common.copy")} title={t("common.copy")}>
                          <Copy className="h-4 w-4" />
                        </button>
                        <button onClick={() => speak(m.text, lang)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800" aria-label={t("assistant.speak")} title={t("assistant.speak")}>
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center gap-2 text-sm text-slate-500">
                    <span className="flex gap-1">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:150ms]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:300ms]" />
                    </span>
                    {t("assistant.thinking")}
                  </span>
                )}
              </div>
            </div>
          ))}
          {error && (
            <Alert>
              {error}{" "}
              <button className="ml-2 font-semibold underline" onClick={() => send(input)} disabled={!input.trim()}>
                {t("common.retry")}
              </button>
            </Alert>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="sticky bottom-0 -mx-4 bg-slate-50/95 px-4 pb-3 pt-2 backdrop-blur dark:bg-slate-950/95 sm:mx-0 sm:px-0">
          {fileIds.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {fileIds.map((id) => {
                const f = data.files.find((x) => x.id === id);
                return (
                  <span key={id} className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-1 text-xs text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                    <Paperclip className="h-3 w-3" /> {f?.name || id}
                    <button onClick={() => setFileIds(fileIds.filter((x) => x !== id))} className="ml-0.5 hover:text-rose-600" aria-label={t("common.delete")}>
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-400 dark:border-slate-700 dark:bg-slate-900"
          >
            <button type="button" onClick={() => setShowFiles(true)} className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title={t("assistant.attach")} aria-label={t("assistant.attach")}>
              <Paperclip className="h-5 w-5" />
            </button>
            {canSpeech && (
              <button type="button" onClick={toggleMic} className={cx("rounded-xl p-2.5", listening ? "animate-pulse bg-rose-100 text-rose-600" : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800")} title={listening ? t("assistant.listening") : t("assistant.voiceInput")} aria-label={t("assistant.voiceInput")}>
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
            )}
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder={listening ? t("assistant.listening") : t("assistant.placeholder")}
              className="max-h-40 min-h-[44px] flex-1 resize-none border-0 bg-transparent focus:ring-0 dark:bg-transparent"
              aria-label={t("assistant.placeholder")}
            />
            {busy ? (
              <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()} aria-label={t("assistant.stop")}>
                <Square className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="submit" disabled={!input.trim()} aria-label={t("assistant.send")}>
                <Send className="h-4 w-4" />
              </Button>
            )}
          </form>
        </div>
      </div>

      <Modal open={showFiles} onClose={() => setShowFiles(false)} title={t("assistant.attach")}>
        <MaterialPicker selected={fileIds} onChange={setFileIds} />
        <Button className="mt-4 w-full" onClick={() => setShowFiles(false)}>
          {t("common.save")}
        </Button>
      </Modal>
      <Modal open={showHistory} onClose={() => setShowHistory(false)} title={t("assistant.history")}>
        {historyList}
      </Modal>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <AssistantInner />
    </Suspense>
  );
}
