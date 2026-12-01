"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { toast } from "@/components/toast";
import { callAI, extractJson, loadAiSettings } from "@/lib/ai-assistant";
import { localGenerateSplit, sanitizeSplit, type CustomSplit } from "@/lib/split-generator";
import { MUSCLE_GROUPS } from "@/lib/constants";
import { cn } from "@/lib/utils";

const SYSTEM = `You are APEX split generator. Return ONLY JSON (no markdown). Valid muscles: ${MUSCLE_GROUPS.join(", ")}. Fields: name, tagline, description, daysPerWeek, generatedBy:"ai", days:[{name,focus,notes,exercises:[{name,muscleGroup,targetSets,repsMin,repsMax,rpeMin,rpeMax,restSeconds,notes,swaps[],focusPriority}]}]. Respect daysPerWeek, session minutes, equipment, focus muscles (priority earlier + more sets), goal.`;

export function AICustomSplitGenerator() {
  const router = useRouter();
  const { activateProgram, createCustomSplit } = useApex();
  const [days, setDays] = useState(4);
  const [minutes, setMinutes] = useState(60);
  const [equipment, setEquipment] = useState("commercial");
  const [focus, setFocus] = useState<string[]>(["Shoulders", "Back"]);
  const [goal, setGoal] = useState("hypertrophy");
  const [style, setStyle] = useState("");
  const [busy, setBusy] = useState(false);
  const [activating, setActivating] = useState(false);
  const [split, setSplit] = useState<CustomSplit | null>(null);
  const [source, setSource] = useState<"ai" | "local" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function toggleMuscle(m: string) {
    setFocus((f) => f.includes(m) ? f.filter((x) => x !== m) : (f.length < 3 ? [...f, m] : f));
  }

  async function generate() {
    setBusy(true);
    setError(null);
    setSplit(null);
    const local = localGenerateSplit({
      daysPerWeek: days,
      sessionMinutes: minutes,
      equipment,
      focusMuscles: focus,
      goal,
      style,
    });

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 25_000);
      try {
        const response = await fetch("/api/ai/split", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ days, minutes, equipment, focus, goal, style }),
          signal: controller.signal,
        });
        if (response.ok) {
          const payload = await response.json();
          if (payload?.ok && payload.split) {
            const sanitized = sanitizeSplit(payload.split, { ...local, generatedBy: "ai" });
            sanitized.generatedBy = "ai";
            setSplit(sanitized);
            setSource("ai");
            toast("AI split generated", "success");
            return;
          }
        }
      } finally {
        window.clearTimeout(timeout);
      }

      const settings = loadAiSettings();
      if (settings.provider === "openai-compatible" && settings.apiKey.trim()) {
        const user = `Generate a ${days}-day split. Session ${minutes} min. Equipment ${equipment}. Focus muscles: ${focus.join(", ")}. Goal: ${goal}. Style/notes: ${style}.`;
        const raw = await callAI(settings, [
          { role: "system", content: SYSTEM },
          { role: "user", content: user },
        ]);
        const parsed = extractJson(raw);
        const sanitized = sanitizeSplit(parsed, { ...local, generatedBy: "ai" });
        sanitized.generatedBy = "ai";
        setSplit(sanitized);
        setSource("ai");
        toast("AI split generated", "success");
        return;
      }

      setSplit(local);
      setSource("local");
      toast("Local split generated", "info");
    } catch (err) {
      setError(
        `AI unavailable: ${err instanceof Error ? err.message : "unknown"}. Using the deterministic local split.`,
      );
      setSplit(local);
      setSource("local");
    } finally {
      setBusy(false);
    }
  }

  function activate() {
    if (!split) return;
    setActivating(true);
    const created = createCustomSplit(split);
    if (!created.ok || !created.value) {
      toast(created.error ?? "Could not create split.", "error");
      setActivating(false);
      return;
    }
    const activated = activateProgram(created.value.programId);
    if (!activated.ok) {
      toast(activated.error ?? "Split created, but could not be activated.", "error");
      setActivating(false);
      return;
    }
    toast("Split activated", "success");
    router.push("/programs");
    setActivating(false);
  }

  return (
    <div className="space-y-5">
      <section className="card p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Wand2 className="h-4 w-4" /></span>
          <div><p className="eyebrow">AI Custom Split Generator</p><h3 className="mt-0.5 text-[13px] font-semibold text-ink">Generate a valid, editable split</h3></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Num label="Days/week" value={days} onChange={setDays} min={2} max={6} />
          <Num label="Session min" value={minutes} onChange={setMinutes} min={20} max={120} />
          <div><label className="eyebrow mb-1.5 block">Equipment</label><select value={equipment} onChange={(e) => setEquipment(e.target.value)} className="field h-9 text-[11px]"><option value="commercial">commercial</option><option value="home">home</option><option value="bodyweight">bodyweight</option></select></div>
        </div>
        <div className="mt-3">
          <p className="eyebrow mb-2">Focus muscles (1–3)</p>
          <div className="flex flex-wrap gap-1.5">{MUSCLE_GROUPS.map((m) => <button key={m} type="button" onClick={() => toggleMuscle(m)} className={cn("rounded-full border px-2.5 py-1 text-[10px] font-medium", focus.includes(m) ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted")}>{m}</button>)}</div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div><label className="eyebrow mb-1.5 block">Goal</label><input value={goal} onChange={(e) => setGoal(e.target.value)} className="field h-9 text-[11px]" /></div>
          <div><label className="eyebrow mb-1.5 block">Style/notes</label><input value={style} onChange={(e) => setStyle(e.target.value)} className="field h-9 text-[11px]" placeholder="e.g. minimal junk volume" /></div>
        </div>
        <button type="button" onClick={generate} disabled={busy} className="btn-primary mt-4 h-10 w-full text-xs">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}Generate split</button>
        {error ? <p className="mt-2 rounded-lg border border-amber-300/20 bg-amber-300/[0.05] px-2.5 py-2 text-[10px] text-amber-100/85">{error}</p> : null}
      </section>

      {split ? (
        <section className="card p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div><p className="eyebrow">{source === "ai" ? "AI-generated" : "Locally generated"}</p><h3 className="mt-0.5 text-[13px] font-semibold text-ink">{split.name}</h3></div>
            <span className="chip border-white/[0.07] bg-white/[0.02] text-faint">{split.daysPerWeek}-day</span>
          </div>
          <div className="space-y-3">
            {split.days.map((d) => (
              <div key={d.id ?? d.name} className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
                <p className="text-[11px] font-semibold text-ink">{d.name}</p>
                <p className="text-[9px] text-faint">{d.focus}</p>
                <ul className="mt-2 space-y-1">{d.exercises.map((e) => <li key={e.id ?? e.name} className="text-[10px] text-muted">• {e.name} — {e.targetSets}×{e.repsMin}-{e.repsMax} @RPE{e.rpeMin}-{e.rpeMax} · {e.restSeconds}s {e.focusPriority ? "· priority" : ""}</li>)}</ul>
              </div>
            ))}
          </div>
          <button type="button" onClick={activate} disabled={activating} className="btn-primary mt-4 h-10 w-full text-xs">{activating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}Activate split</button>
        </section>
      ) : null}
    </div>
  );
}

function Num({ label, value, onChange, min, max }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number }) {
  return <div><label className="eyebrow mb-1.5 block">{label}</label><input type="number" value={value} onChange={(e) => onChange(Number(e.target.value) || min)} className="field h-9 text-[11px]" /></div>;
}
