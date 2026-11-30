"use client";

import { useState } from "react";
import { Loader2, Moon, Zap } from "lucide-react";
import { saveReadinessCheckIn } from "@/app/actions";
import { toast } from "@/components/toast";

function Slider({ label, value, onChange, min = 1, max = 5 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-[11px] font-medium text-muted">{label}</label>
        <span className="font-mono text-[11px] tabular-nums text-ink">{value}/{max}</span>
      </div>
      <input type="range" min={min} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} className="range-accent" style={{ "--range-progress": `${((value - min) / (max - min)) * 100}%`, "--range-color": "#22d3ee" } as React.CSSProperties} />
    </div>
  );
}

export function ReadinessCheckInForm() {
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState(4);
  const [soreness, setSoreness] = useState(2);
  const [energy, setEnergy] = useState(4);
  const [stress, setStress] = useState(2);
  const [steps, setSteps] = useState<number | "">("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await saveReadinessCheckIn({
        sleepHours,
        sleepQuality,
        soreness,
        energy,
        stress,
        steps: steps === "" ? null : Number(steps),
        notes: notes.trim() || null,
      });
      if (!result.ok) { toast(result.error, "error"); setSaving(false); return; }
      toast("Readiness saved", "success");
      setNotes("");
      setSaving(false);
    } catch {
      toast("Could not save readiness.", "error");
      setSaving(false);
    }
  }

  const lowSleep = sleepHours < 6.5;
  const highSoreness = soreness >= 4;
  const lowEnergy = energy <= 2;
  const highStress = stress >= 4;

  return (
    <form onSubmit={submit} className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Moon className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">Readiness</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Today's recovery</h3>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label className="eyebrow mb-1.5 block">Sleep hours</label>
          <input type="number" step="0.5" min={0} max={14} value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value) || 0)} className="field h-9 text-[11px]" />
        </div>
        <Slider label="Sleep quality" value={sleepQuality} onChange={setSleepQuality} />
        <Slider label="Soreness" value={soreness} onChange={setSoreness} />
        <Slider label="Energy" value={energy} onChange={setEnergy} />
        <Slider label="Stress" value={stress} onChange={setStress} />
        <div>
          <label className="eyebrow mb-1.5 block">Steps (optional)</label>
          <input type="number" value={steps} onChange={(e) => setSteps(e.target.value === "" ? "" : Number(e.target.value))} className="field h-9 text-[11px]" />
        </div>
        <div>
          <label className="eyebrow mb-1.5 block">Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="field min-h-[70px] resize-none text-[11px]" maxLength={500} />
        </div>
      </div>

      {(lowSleep || highSoreness || lowEnergy || highStress) ? (
        <div className="mt-4 rounded-xl border border-amber-300/15 bg-amber-300/[0.04] p-3">
          <p className="flex items-center gap-1.5 text-[10.5px] text-amber-100/85"><Zap className="h-3 w-3" /> Actionable notes</p>
          <ul className="mt-1.5 space-y-1 text-[10px] text-amber-100/75">
            {lowSleep ? <li>Low sleep: reduce volume 10–20%, prioritize compounds, protect sleep tonight.</li> : null}
            {highSoreness ? <li>High soreness: avoid max RPE; use lighter technique work and longer rest.</li> : null}
            {lowEnergy ? <li>Low energy: consider carbs pre-workout and hydration/electrolytes.</li> : null}
            {highStress ? <li>High stress: keep sessions shorter; don't chase PRs.</li> : null}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-[10.5px] text-emerald-200/80">Recovery looks solid — train as planned.</p>
      )}

      <button type="submit" disabled={saving} className="btn-primary mt-5 h-10 w-full text-xs">
        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null} Save check-in
      </button>
    </form>
  );
}
