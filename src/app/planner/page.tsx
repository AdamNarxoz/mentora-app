"use client";

import { useState } from "react";
import { CalendarCheck, Check, Plus, Sparkles, Trash2 } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { useStore } from "@/context/StoreContext";
import { api, todayISO } from "@/lib/client/api";
import { SubjectSelect } from "@/components/files";
import { Alert, Badge, Button, Card, Empty, Input, Label, PageHeader, Select, Spinner, Tabs, cx, useToast } from "@/components/ui";
import type { Task } from "@/lib/types";

export default function PlannerPage() {
  const { t, lang, fmtDate, aiError } = useI18n();
  const { data, save, remove, put, loaded } = useStore();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [tab, setTab] = useState<"active" | "done">("active");
  const [goal, setGoal] = useState("");
  const [planBusy, setPlanBusy] = useState(false);
  const [planErr, setPlanErr] = useState("");
  const today = todayISO();

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await save("tasks", { title: title.trim(), due: due || null, priority, subjectId, done: false });
    setTitle("");
    setDue("");
  };

  const aiPlan = async () => {
    setPlanBusy(true);
    setPlanErr("");
    try {
      const r = await api<{ tasks: Task[] }>("/api/ai/generate", { method: "POST", json: { kind: "plan", lang, topic: goal, today, subjectId } });
      r.tasks.forEach((x) => put("tasks", x));
      toast(t("planner.aiAdded", { n: r.tasks.length }));
      setGoal("");
    } catch (e) {
      setPlanErr(aiError(e));
    } finally {
      setPlanBusy(false);
    }
  };

  const prio = { high: 0, medium: 1, low: 2 };
  const list = data.tasks
    .filter((x) => (tab === "done" ? x.done : !x.done))
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999") || prio[a.priority] - prio[b.priority]);

  return (
    <div>
      <PageHeader icon={<CalendarCheck className="h-5 w-5" />} title={t("planner.title")} subtitle={t("planner.subtitle")} />
      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold text-slate-900 dark:text-white">{t("planner.new")}</h2>
          <form onSubmit={add} className="space-y-3">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("planner.taskPlaceholder")} maxLength={200} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <Label>{t("planner.due")}</Label>
                <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
              <div>
                <Label>{t("planner.priority")}</Label>
                <Select value={priority} onChange={(e) => setPriority(e.target.value as Task["priority"])}>
                  <option value="high">{t("planner.high")}</option>
                  <option value="medium">{t("planner.medium")}</option>
                  <option value="low">{t("planner.low")}</option>
                </Select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <Label>{t("common.subject")}</Label>
                <SubjectSelect value={subjectId} onChange={setSubjectId} />
              </div>
            </div>
            <Button type="submit" disabled={!title.trim()}>
              <Plus className="h-4 w-4" /> {t("common.add")}
            </Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <Sparkles className="h-4 w-4 text-indigo-500" /> {t("planner.aiPlan")}
          </h2>
          <p className="mb-3 text-sm text-slate-500">{t("planner.aiPlanHint")}</p>
          <Input value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={t("planner.aiPlanPlaceholder")} maxLength={300} />
          {planErr && (
            <div className="mt-3">
              <Alert>{planErr}</Alert>
            </div>
          )}
          <Button className="mt-3" onClick={aiPlan} loading={planBusy} disabled={!goal.trim()}>
            <Sparkles className="h-4 w-4" /> {t("gen.generate")}
          </Button>
        </Card>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "active", label: t("planner.active"), count: data.tasks.filter((x) => !x.done).length },
          { id: "done", label: t("planner.done"), count: data.tasks.filter((x) => x.done).length },
        ]}
      />
      {!loaded ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty icon={<CalendarCheck className="h-10 w-10" />} text={t("planner.empty")} />
      ) : (
        <ul className="space-y-2">
          {list.map((x) => {
            const overdue = !x.done && x.due && x.due < today;
            const subject = data.subjects.find((s) => s.id === x.subjectId);
            return (
              <li key={x.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                <button
                  onClick={() => save("tasks", { ...x, done: !x.done })}
                  className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", x.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-indigo-500 dark:border-slate-600")}
                  aria-label={x.title}
                  aria-pressed={x.done}
                >
                  {x.done && <Check className="h-3.5 w-3.5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={cx("text-sm", x.done ? "text-slate-400 line-through" : "text-slate-900 dark:text-white")}>{x.title}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                    {x.due && (
                      <span className={overdue ? "font-medium text-rose-600" : "text-slate-500"}>
                        {x.due === today ? t("planner.today") : fmtDate(x.due + "T00:00:00", { day: "numeric", month: "short" })}
                        {overdue && ` · ${t("planner.overdue")}`}
                      </span>
                    )}
                    <Badge color={x.priority === "high" ? "red" : x.priority === "medium" ? "amber" : "slate"}>{t(`planner.${x.priority}`)}</Badge>
                    {subject && <Badge color="indigo">{subject.name}</Badge>}
                  </div>
                </div>
                <button onClick={() => remove("tasks", x.id)} className="p-1.5 text-slate-400 hover:text-rose-500" aria-label={t("common.delete")}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
