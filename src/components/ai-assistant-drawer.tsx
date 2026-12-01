"use client";

import { useEffect, useMemo, useState } from "react";
import { Bot, Loader2, Send, Settings, X } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { getDashboardDataFromState } from "@/lib/apex/selectors";
import { useApp } from "@/components/nutrition/app-provider";
import { dayNutrients, getDayTargetInfo } from "@/lib/nutrition/nutrition";
import { loadFocusProfile } from "@/lib/focus";
import {
  callAI,
  clearChat,
  formatMacro,
  formatNum,
  loadAiSettings,
  loadChat,
  localAnswer,
  saveAiSettings,
  saveChat,
  type AssistantContext,
  type ChatMessage,
} from "@/lib/ai-assistant";
import { cn } from "@/lib/utils";
import { lockBodyScroll } from "@/lib/scroll-lock";

const PROMPTS = [
  "What should I train today?",
  "How many hard sets are left per muscle this week?",
  "What can I eat for remaining protein/carbs/fat/fiber?",
  "Build a warm-up ramp for my working weight",
  "Suggest a joint-friendly swap",
  "Am I stalled on a lift?",
  "Plateau / deload advice",
  "Explain RPE/RIR simply",
  "Recipe in 30 minutes for remaining macros",
  "Review my readiness and suggest adjustments",
];

function uid() {
  return `m_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function AiAssistantDrawer() {
  const { state, selectedDate } = useApp();
  const { state: trainingState } = useApex();
  const [open, setOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState(loadAiSettings());
  const [contextText, setContextText] = useState("Loading context…");
  const [contextObj, setContextObj] = useState<AssistantContext | null>(null);

  useEffect(() => { setMessages(loadChat()); }, []);
  useEffect(() => { saveChat(messages); }, [messages]);

  useEffect(() => {
    const openAssistant = () => setOpen(true);
    const onSyncApplied = (event: Event) => {
      const key = (event as CustomEvent<{ key?: string }>).detail?.key;
      if (!key || key === "ai") setSettings(loadAiSettings());
    };
    window.addEventListener("apex:open-assistant", openAssistant);
    window.addEventListener("apex:sync-applied", onSyncApplied);
    return () => {
      window.removeEventListener("apex:open-assistant", openAssistant);
      window.removeEventListener("apex:sync-applied", onSyncApplied);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const release = lockBodyScroll();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      release();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    const ctx = {
      dashboard: getDashboardDataFromState(trainingState),
      readiness: [...trainingState.readiness].sort(
        (a, b) => Date.parse(b.date) - Date.parse(a.date),
      ),
    };
    setContextText(buildContextText(ctx, state, selectedDate));
    setContextObj(buildAssistantContext(ctx, state, selectedDate));
  }, [state, selectedDate, open, trainingState]);

  const canUseAi = settings.provider === "openai-compatible" && settings.apiKey.trim() && settings.endpoint.trim();

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setInput("");
    setError(null);
    const userMsg: ChatMessage = { id: uid(), role: "user", content: question, ts: Date.now() };
    const next = [...messages, userMsg];
    setMessages(next);
    setBusy(true);
    try {
      let answer: string;
      if (canUseAi) {
        const system = `You are APEX, a science-based gym + nutrition assistant. Use app context. Be concise, practical, non-shaming. Context:\n${contextText}`;
        answer = await callAI(settings, [
          { role: "system", content: system },
          ...next.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        ]);
      } else {
        answer = localAnswer(question, contextText, contextObj);
      }
      setMessages([...next, { id: uid(), role: "assistant", content: answer, ts: Date.now() }]);
    } catch (err) {
      setError(`AI unavailable: ${err instanceof Error ? err.message : "unknown"}. Using local fallback.`);
      setMessages([...next, { id: uid(), role: "assistant", content: localAnswer(question, contextText, contextObj), ts: Date.now() }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[60] hidden items-center gap-2 rounded-full border border-accent/30 bg-panel/95 px-4 py-2.5 text-[12px] font-medium text-accent shadow-lg backdrop-blur lg:inline-flex"
        aria-label="Open AI assistant"
      >
        <Bot className="h-4 w-4" /> AI
      </button>

      {open ? (
        <div className="fixed inset-0 z-[80] flex justify-end bg-black/50" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <aside className="flex h-[100dvh] w-full max-w-md flex-col border-l border-edge bg-panel px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))]">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div className="flex min-w-0 items-center gap-2">
                <Bot className="h-4 w-4 shrink-0 text-accent" />
                <p className="truncate text-[13px] font-semibold text-ink">APEX Assistant</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" onClick={() => setShowSettings((v) => !v)} className="btn-ghost h-8 text-[10px]"><Settings className="h-3.5 w-3.5" />Settings</button>
                <button type="button" onClick={() => { clearChat(); setMessages([]); }} className="btn-secondary h-8 text-[10px]">New Chat</button>
                <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-white/[0.06] hover:text-ink"><X className="h-4 w-4" /></button>
              </div>
            </div>

            {showSettings ? <AiSettingsPanel settings={settings} setSettings={setSettings} /> : null}

            <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain">
              {messages.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-[11px] text-faint">Ask about your training, volume, remaining macros, recipes, or readiness. {canUseAi ? "Using configured API." : "Offline local fallback."}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PROMPTS.map((p) => (
                      <button key={p} type="button" onClick={() => send(p)} className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 text-[10px] text-muted hover:border-white/20 hover:text-ink">{p}</button>
                    ))}
                  </div>
                </div>
              ) : messages.map((m) => (
                <div key={m.id} className={cn("rounded-xl border p-2.5 text-[11px] leading-relaxed", m.role === "user" ? "border-accent/20 bg-accent/[0.05] text-ink" : "border-white/[0.055] bg-white/[0.015] text-muted")}>
                  <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{m.role === "user" ? "You" : "APEX"}</p>
                  <p className="mt-1 whitespace-pre-wrap">{m.content}</p>
                </div>
              ))}
              {busy ? <div className="flex items-center gap-2 text-[11px] text-faint"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…</div> : null}
              {error ? <p className="rounded-lg border border-amber-300/20 bg-amber-300/[0.05] px-2.5 py-2 text-[10px] text-amber-100/85">{error}</p> : null}
            </div>

            <div className="mt-3 flex shrink-0 gap-2">
              <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(input); }} placeholder="Ask APEX…" className="field h-10 min-w-0 flex-1 text-[11px]" />
              <button type="button" onClick={() => send(input)} disabled={busy || !input.trim()} className="btn-primary h-10 shrink-0 px-4 text-[11px]"><Send className="h-3.5 w-3.5" /></button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

function AiSettingsPanel({ settings, setSettings }: { settings: ReturnType<typeof loadAiSettings>; setSettings: (s: ReturnType<typeof loadAiSettings>) => void }) {
  const [local, setLocal] = useState(settings);
  const [saved, setSaved] = useState(false);
  useEffect(() => { setLocal(settings); }, [settings]);
  return (
    <div className="mt-3 max-h-[45dvh] space-y-2 overflow-y-auto overscroll-contain rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
      <p className="eyebrow">API settings (private, synced when signed in)</p>
      <label className="block">
        <span className="text-[9px] text-faint">Provider</span>
        <select value={local.provider} onChange={(e) => setLocal({ ...local, provider: e.target.value as ReturnType<typeof loadAiSettings>["provider"] })} className="field h-8 text-[10px]">
          <option value="local-only">local-only fallback</option>
          <option value="openai-compatible">OpenAI-compatible API</option>
        </select>
      </label>
      <label className="block">
        <span className="text-[9px] text-faint">API key</span>
        <input type="password" value={local.apiKey} onChange={(e) => setLocal({ ...local, apiKey: e.target.value })} className="field h-8 text-[10px]" placeholder="local + your private cloud row" />
      </label>
      <label className="block">
        <span className="text-[9px] text-faint">Endpoint</span>
        <input value={local.endpoint} onChange={(e) => setLocal({ ...local, endpoint: e.target.value })} className="field h-8 text-[10px]" />
      </label>
      <label className="block">
        <span className="text-[9px] text-faint">Model</span>
        <input value={local.model} onChange={(e) => setLocal({ ...local, model: e.target.value })} className="field h-8 text-[10px]" />
      </label>
      <button type="button" onClick={() => { saveAiSettings(local); setSettings(loadAiSettings()); setSaved(true); setTimeout(() => setSaved(false), 1800); }} className="btn-primary h-8 w-full text-[10px]">Save settings</button>
      {saved ? <p className="text-[9px] font-medium text-emerald-300">Saved. Syncs to your private cloud row when signed in; never committed to Git.</p> : null}
    </div>
  );
}

function buildContextText(ctx: any, state: ReturnType<typeof useApp>["state"], selectedDate: string): string {
  const c = buildAssistantContext(ctx, state, selectedDate);
  const lines: string[] = [];
  if (c.activeSplit) lines.push(`Active split: ${c.activeSplit}`);
  if (c.nextWorkout) lines.push(`Next workout: ${c.nextWorkout}`);
  if (c.activeSession) lines.push(`Active session: ${c.activeSession}`);
  lines.push(`Week hard sets: ${formatNum(c.weekHardSets ?? 0)}; tonnage: ${formatNum(c.weekTonnageKg ?? 0)}kg; sessions: ${formatNum(c.weekSessions ?? 0)}`);
  lines.push(`Focus muscles: ${(c.focusMuscles ?? []).join(", ") || "none"}; days: ${c.trainingDays ?? "n/a"}; minutes: ${c.sessionMinutes ?? "n/a"}; equipment: ${c.equipment ?? "n/a"}`);
  lines.push(`Goal: ${c.goal ?? "n/a"}; target kcal ${formatNum(c.targetCalories ?? 0)}; goal kg ${formatNum(c.goalWeightKg ?? 0)}`);
  lines.push(`Today: ${formatNum(c.todayCalories ?? 0)}kcal P${formatMacro(c.todayProtein ?? 0)} C${formatMacro(c.todayCarbs ?? 0)} F${formatMacro(c.todayFat ?? 0)} fiber${formatMacro(c.todayFiber ?? 0)}`);
  lines.push(`Remaining: ${formatNum(c.remainingCalories ?? 0)}kcal P${formatMacro(c.remainingProtein ?? 0)} C${formatMacro(c.remainingCarbs ?? 0)} F${formatMacro(c.remainingFat ?? 0)} fiber${formatMacro(c.remainingFiber ?? 0)}`);
  lines.push(`Latest weight: ${c.latestWeightKg != null ? `${formatNum(c.latestWeightKg, 1)} kg` : "n/a"}`);
  return lines.join("\n");
}

function buildAssistantContext(ctx: any, state: ReturnType<typeof useApp>["state"], selectedDate: string): AssistantContext {
  const focus = loadFocusProfile();
  const d = ctx?.dashboard;
  const consumed = state ? dayNutrients(state.entries, selectedDate) : null;
  const target = state ? getDayTargetInfo(state.targets, state.profile, selectedDate).targets : null;
  const remaining = consumed && target ? {
    calories: Math.max(0, target.calories - consumed.calories),
    protein: Math.max(0, target.protein - consumed.protein),
    carbs: Math.max(0, target.carbs - consumed.carbs),
    fat: Math.max(0, target.fat - consumed.fat),
    fiber: Math.max(0, target.fiber - consumed.fiber),
  } : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const latestWeight = state ? [...state.weighIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1) : null;
  const readiness = ctx?.readiness?.[0];
  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    activeSplit: d?.activeProgram?.name,
    nextWorkout: d?.nextWorkout?.name,
    activeSession: d?.activeSession?.name ?? null,
    nextWorkoutExercises: (d?.nextWorkout?.exercises ?? []).slice(0, 6).map((e: any) =>
      `${e.name} ${e.targetSets}×${e.repsMin}–${e.repsMax} @RPE${e.rpeMin}–${e.rpeMax}`),
    focusMuscles: focus.priorityMuscles,
    trainingDays: focus.trainingDays,
    sessionMinutes: focus.sessionMinutes,
    equipment: focus.equipment,
    weekHardSets: d?.volumeWeek?.totalSets ?? 0,
    weekTonnageKg: Math.round(d?.weekStats?.tonnage ?? 0),
    weekSessions: d?.weekStats?.sessions ?? 0,
    volumeByMuscle: d?.volumeWeek?.counts ?? {},
    goal: state?.profile.goal,
    goalWeightKg: round1(state?.profile.goalWeightKg ?? 0),
    latestWeightKg: latestWeight ? round1(latestWeight.weightKg) : null,
    todayCalories: Math.round(consumed?.calories ?? 0),
    todayProtein: round1(consumed?.protein ?? 0),
    todayCarbs: round1(consumed?.carbs ?? 0),
    todayFat: round1(consumed?.fat ?? 0),
    todayFiber: round1(consumed?.fiber ?? 0),
    targetCalories: target?.calories ?? 0,
    targetProtein: target?.protein ?? 0,
    targetCarbs: target?.carbs ?? 0,
    targetFat: target?.fat ?? 0,
    targetFiber: target?.fiber ?? 0,
    remainingCalories: Math.round(remaining.calories),
    remainingProtein: round1(remaining.protein),
    remainingCarbs: round1(remaining.carbs),
    remainingFat: round1(remaining.fat),
    remainingFiber: round1(remaining.fiber),
    readiness: readiness ? {
      sleepHours: round1(readiness.sleepHours ?? 0),
      sleepQuality: readiness.sleepQuality,
      soreness: readiness.soreness,
      energy: readiness.energy,
      stress: readiness.stress,
    } : undefined,
  };
}
