export type AiProvider = "openai-compatible" | "local-only";

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  endpoint: string;
  model: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  ts: number;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: "local-only",
  apiKey: "",
  endpoint: "https://api.openai.com/v1/chat/completions",
  model: "gpt-4o-mini",
};

const SETTINGS_KEY = "apex.ai.v1";
const CHAT_KEY = "apex.ai.chat.v1";

export function loadAiSettings(): AiSettings {
  if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    return { ...DEFAULT_AI_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: AiSettings) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadChat(): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(CHAT_KEY) || "[]");
  } catch {
    return [];
  }
}

export function saveChat(messages: ChatMessage[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CHAT_KEY, JSON.stringify(messages.slice(-50)));
}

export function clearChat() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CHAT_KEY);
}

export function stripMarkdown(input: string): string {
  return input.replace(/```[\s\S]*?```/g, "").replace(/[*_#`]/g, "").trim();
}

/** Try to extract JSON from raw AI text (handles ```json fences and markdown). */
export function extractJson<T = unknown>(input: string): T | null {
  let s = input.trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last > first) s = s.slice(first, last + 1);
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

export async function callAI(
  settings: AiSettings,
  messages: { role: string; content: string }[],
): Promise<string> {
  if (!settings.apiKey.trim()) throw new Error("No API key configured.");
  if (!settings.endpoint.trim()) throw new Error("No endpoint configured.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort("Request timed out after 45s"), 45000);
  try {
    const isGoogle = /generativelanguage\.googleapis\.com/i.test(settings.endpoint);
    const isGemini3 = /gemini-3(?:\.\d+)?/i.test(settings.model);
    const body: Record<string, unknown> = {
      model: settings.model,
      messages,
      temperature: 0.4,
    };
    if (isGoogle && isGemini3) body.reasoning_effort = "minimal";
    const res = await fetch(settings.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.apiKey.trim()}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`API error ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`);
    }
    const data = await res.json();
    const content =
      data?.choices?.[0]?.message?.content ??
      data?.content?.[0]?.text ??
      data?.message?.content ??
      data?.text ??
      "";
    if (!content) throw new Error("Empty AI response.");
    return String(content);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Request timed out after 45s");
    }
    if (error instanceof Error && /aborted/i.test(error.message)) {
      throw new Error("Request timed out after 45s");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/* ------------------------------------------------------------------ */
/* Formatting helpers (no ugly floats)                                */
/* ------------------------------------------------------------------ */

export function formatNum(value: unknown, digits = 0): string {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "0";
  const rounded = Number(n.toFixed(digits));
  return rounded.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });
}

export function formatMacro(value: unknown): string {
  // 1 decimal when needed, trim trailing .0
  const s = formatNum(value, 1);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
}

export function formatWeight(value: unknown): string {
  return formatNum(value, 1);
}

export function formatTonnage(value: unknown): string {
  return formatNum(value, 0);
}

export function formatPct(value: unknown): string {
  return formatNum(value, 1);
}

/* ------------------------------------------------------------------ */
/* Structured context                                                  */
/* ------------------------------------------------------------------ */

export interface AssistantContext {
  activeSplit?: string;
  nextWorkout?: string;
  activeSession?: string | null;
  nextWorkoutExercises?: string[];
  focusMuscles?: string[];
  trainingDays?: number;
  sessionMinutes?: number;
  equipment?: string;
  weekHardSets?: number;
  weekTonnageKg?: number;
  weekSessions?: number;
  volumeByMuscle?: Record<string, number>;
  goal?: string;
  goalWeightKg?: number;
  latestWeightKg?: number | null;
  todayCalories?: number;
  todayProtein?: number;
  todayCarbs?: number;
  todayFat?: number;
  todayFiber?: number;
  targetCalories?: number;
  targetProtein?: number;
  targetCarbs?: number;
  targetFat?: number;
  targetFiber?: number;
  remainingCalories?: number;
  remainingProtein?: number;
  remainingCarbs?: number;
  remainingFat?: number;
  remainingFiber?: number;
  readiness?: { sleepHours?: number; sleepQuality?: number; soreness?: number; energy?: number; stress?: number };
}

const MEV = 8;

function underMev(volume?: Record<string, number>): string[] {
  if (!volume) return [];
  return Object.entries(volume)
    .filter(([, n]) => n < MEV)
    .sort((a, b) => a[1] - b[1])
    .map(([m, n]) => `${m} ${formatNum(n)}/${MEV}`)
    .slice(0, 4);
}

/** Local data-based fallback answer with clean, direct, sectioned output. */
export function localAnswer(question: string, context: string, structured?: AssistantContext | null): string {
  const q = question.toLowerCase().trim();
  const ctx = structured ?? {};
  const remaining: Required<Pick<AssistantContext, "remainingCalories" | "remainingProtein" | "remainingCarbs" | "remainingFat" | "remainingFiber">> = {
    remainingCalories: Math.max(0, Math.round(ctx.remainingCalories ?? 0)),
    remainingProtein: Math.max(0, Math.round((ctx.remainingProtein ?? 0) * 10) / 10),
    remainingCarbs: Math.max(0, Math.round((ctx.remainingCarbs ?? 0) * 10) / 10),
    remainingFat: Math.max(0, Math.round((ctx.remainingFat ?? 0) * 10) / 10),
    remainingFiber: Math.max(0, Math.round((ctx.remainingFiber ?? 0) * 10) / 10),
  };

  /* ---- What should I train today? ---- */
  if (q.includes("train today") || q.includes("what should i train") || (q.includes("workout") && q.includes("today"))) {
    const lines: string[] = ["**What to train today**", ""];
    if (ctx.activeSession) {
      lines.push(`Resume active session: **${ctx.activeSession}**. Keep RPE honest; log weight × reps @ RPE.`);
    } else if (ctx.nextWorkout) {
      lines.push(`Start **${ctx.nextWorkout}**${ctx.activeSplit ? ` from ${ctx.activeSplit}` : ""}.`);
      if (ctx.nextWorkoutExercises?.length) {
        lines.push("", "**First exercises**");
        for (const ex of ctx.nextWorkoutExercises.slice(0, 5)) lines.push(`- ${ex}`);
      }
    } else {
      lines.push("No active split/next workout. Open Training → Focus & Splits to generate a valid split.");
    }
    const focus = ctx.focusMuscles ?? [];
    if (focus.length) lines.push("", `**Focus muscles:** ${focus.join(", ")} — keep them earlier and slightly higher volume.`);
    const under = underMev(ctx.volumeByMuscle);
    if (under.length) lines.push("", `**Below MEV (~${MEV} sets):** ${under.join(", ")}. Consider +1–2 sets if recovery is good.`);
    if (ctx.readiness?.soreness && ctx.readiness.soreness >= 4) lines.push("", "**Readiness note:** soreness is high — reduce volume 10–20%, don't chase PRs.");
    return lines.join("\n").trim();
  }

  /* ---- What should I eat next? ---- */
  if (q.includes("eat next") || q.includes("what should i eat") || q.includes("meal next")) {
    const lines: string[] = ["**What to eat next**", ""];
    lines.push(`Remaining today: **${formatNum(remaining.remainingCalories)} kcal** · P ${formatMacro(remaining.remainingProtein)}g · C ${formatMacro(remaining.remainingCarbs)}g · F ${formatMacro(remaining.remainingFat)}g · Fiber ${formatMacro(remaining.remainingFiber)}g.`);
    lines.push("");
    const proteinNeed = remaining.remainingProtein;
    if (proteinNeed >= 15) {
      lines.push(`Prioritize protein: +${formatMacro(proteinNeed)}g. Good matches: Greek yogurt, cottage cheese, chicken/turkey breast, tuna, eggs/egg whites, whey, tofu, shrimp.`);
    } else if (remaining.remainingCalories >= 150) {
      lines.push("Protein is close; add fiber/carbs/fat to fit remaining calories. Check Food & Recipes → Remaining matcher.");
    } else {
      lines.push("Macros are close; a small high-volume snack (berries, spinach, cottage cheese) fits. No punishment for slightly over.");
    }
    if (remaining.remainingFiber >= 4) lines.push(`Add fiber: +${formatMacro(remaining.remainingFiber)}g (broccoli, berries, lentils, chia, avocado).`);
    lines.push("", "One-click logging in Food & Recipes; create custom foods/recipes if needed.");
    return lines.join("\n").trim();
  }

  /* ---- Remaining macros ---- */
  if (q.includes("remaining") || q.includes("macro") || q.includes("left") || q.includes("what can i eat")) {
    return [
      "**Remaining today**",
      "",
      `- Calories: **${formatNum(remaining.remainingCalories)} kcal**`,
      `- Protein: **${formatMacro(remaining.remainingProtein)}g**`,
      `- Carbs: **${formatMacro(remaining.remainingCarbs)}g**`,
      `- Fat: **${formatMacro(remaining.remainingFat)}g**`,
      `- Fiber: **${formatMacro(remaining.remainingFiber)}g**`,
      "",
      `Targets: ${formatNum(ctx.targetCalories ?? 0)} kcal · P${formatMacro(ctx.targetProtein ?? 0)} C${formatMacro(ctx.targetCarbs ?? 0)} F${formatMacro(ctx.targetFat ?? 0)}. Adherence-neutral; no shame.`,
    ].join("\n");
  }

  /* ---- How is my progress? ---- */
  if (q.includes("progress") || q.includes("how am i") || q.includes("how is my")) {
    const lines: string[] = ["**Progress snapshot**", ""];
    lines.push(`Training this week: **${formatNum(ctx.weekSessions ?? 0)} sessions**, **${formatNum(ctx.weekHardSets ?? 0)} hard sets**, **${formatTonnage(ctx.weekTonnageKg ?? 0)}kg tonnage**.`);
    if (ctx.weekHardSets != null) {
      const under = underMev(ctx.volumeByMuscle);
      lines.push(under.length ? `Below MEV: ${under.join(", ")}.` : "No obvious below-MEV muscle from current data.");
    }
    lines.push("", `Nutrition today: ${formatNum(ctx.todayCalories ?? 0)}kcal · P${formatMacro(ctx.todayProtein ?? 0)}; remaining P${formatMacro(remaining.remainingProtein)} / ${formatNum(remaining.remainingCalories)}kcal.`);
    if (ctx.latestWeightKg != null) lines.push("", `Weight: **${formatWeight(ctx.latestWeightKg)}kg**; goal **${formatWeight(ctx.goalWeightKg ?? 0)}kg**; goal type **${ctx.goal ?? "n/a"}**.`);
    return lines.join("\n").trim();
  }

  /* ---- Weekly volume / sets ---- */
  if (q.includes("volume") || q.includes("sets") || q.includes("muscle")) {
    const lines: string[] = ["**Weekly hard sets**", ""];
    lines.push(`Total: **${formatNum(ctx.weekHardSets ?? 0)}** hard sets; **${formatTonnage(ctx.weekTonnageKg ?? 0)}kg** tonnage. Reference ~MEV ${MEV} / MAV 12–18 / MRV 20.`);
    const entries = Object.entries(ctx.volumeByMuscle ?? {}).sort((a, b) => b[1] - a[1]);
    if (entries.length) {
      lines.push("", "**By muscle**");
      for (const [m, n] of entries.slice(0, 9)) lines.push(`- ${m}: ${formatNum(n)}${n < MEV ? ` (below MEV ~${MEV})` : ""}`);
    }
    const focus = ctx.focusMuscles ?? [];
    if (focus.length) lines.push("", `Focus muscles: ${focus.join(", ")}.`);
    return lines.join("\n").trim();
  }

  /* ---- Warm-up ---- */
  if (q.includes("warm") || q.includes("warmup")) {
    return ["**Warm-up ramp**", "", "- Empty bar / light ×5–8", "- ~50% ×5", "- ~70% ×3", "- ~85% ×1–2", "- Working set", "", "Skip on isolation lifts. Use Warm-Up & Plate Calculator. Rest 60–90s between warm-ups; 2–3 min before heavy working set."].join("\n");
  }

  /* ---- Plateau / deload ---- */
  if (q.includes("stall") || q.includes("plateau") || q.includes("deload")) {
    return ["**Plateau / deload check**", "", "- If e1RM flat 2–3 sessions: add +1 rep/set before +2.5kg; check RIR; consider joint-friendly swap.", "- If RPE rising + flat e1RM + poor sleep/soreness: reduce volume 10–20% or deload 1 week.", "- Keep totals/quality stable; don't grind sloppy reps."].join("\n");
  }

  /* ---- RPE/RIR ---- */
  if (q.includes("rpe") || q.includes("rir")) {
    return ["**RPE / RIR**", "", "- RPE ~1–10; ~RPE 8 = ~2 reps in reserve.", "- Hypertrophy: ~0–3 RIR (RPE 7–10).", "- Use controlled eccentric + clean concentric; stop if form breaks."].join("\n");
  }

  /* ---- Fallback: short sections, no raw key=value dump ---- */
  const lines: string[] = ["**Answer**", ""];
  if (ctx.activeSplit || ctx.nextWorkout) lines.push(`Training: ${ctx.activeSplit ?? ""}${ctx.nextWorkout ? ` · next ${ctx.nextWorkout}` : ""}.`);
  if (ctx.remainingProtein != null || ctx.remainingCalories != null) {
    lines.push(`Remaining: ${formatNum(remaining.remainingCalories)}kcal · P${formatMacro(remaining.remainingProtein)} · C${formatMacro(remaining.remainingCarbs)} · F${formatMacro(remaining.remainingFat)} · fiber${formatMacro(remaining.remainingFiber)}.`);
  }
  if (ctx.weekHardSets != null) lines.push(`Weekly: ${formatNum(ctx.weekHardSets)} sets, ${formatTonnage(ctx.weekTonnageKg ?? 0)}kg, ${formatNum(ctx.weekSessions ?? 0)} sessions.`);
  lines.push("", "Try a more specific question, or connect an API key in Settings. Offline local answer.");
  return lines.join("\n").trim();
}
