"use client";

import { useMemo, useState } from "react";
import { Calculator, Flame } from "lucide-react";
import { loadFocusProfile } from "@/lib/focus";
import { cn } from "@/lib/utils";

export function WarmupRamp({ workingWeight, workingReps }: { workingWeight: number; workingReps: number }) {
  const [barWeight, setBarWeight] = useState(loadFocusProfile().barWeightKg);
  const [skipIsolation, setSkipIsolation] = useState(false);
  const steps = useMemo(() => {
    const w = Math.max(0, workingWeight);
    const reps = Math.max(1, workingReps);
    const ramp = [
      { pct: 0.5, reps: Math.max(5, Math.round(reps * 0.6)) },
      { pct: 0.7, reps: Math.max(3, Math.round(reps * 0.45)) },
      { pct: 0.85, reps: Math.max(2, Math.round(reps * 0.35)) },
    ];
    const out: Array<{ weight: number; reps: number; label: string }> = [];
    if (w > barWeight) out.push({ weight: barWeight, reps: 8, label: "Empty bar / light" });
    for (const r of ramp) {
      const weight = Math.round((w * r.pct) / 2.5) * 2.5;
      if (weight > barWeight && weight < w) out.push({ weight, reps: r.reps, label: `${Math.round(r.pct * 100)}%` });
    }
    // dedupe
    const seen = new Set<string>();
    return out.filter((s) => {
      const key = `${s.weight}-${s.reps}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [workingWeight, workingReps, barWeight]);

  return (
    <div className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-faint"><Flame className="h-3 w-3" /> Warm-up ramp</p>
        <label className="flex items-center gap-1.5 text-[10px] text-muted">
          <input type="checkbox" checked={skipIsolation} onChange={(e) => setSkipIsolation(e.target.checked)} className="h-3 w-3" />
          Skip on isolations
        </label>
      </div>
      <div className="mb-2 flex items-center gap-2">
        <label className="text-[10px] text-faint">Bar</label>
        <input type="number" value={barWeight} onChange={(e) => setBarWeight(Number(e.target.value) || 0)} className="field h-7 w-20 text-[11px]" />
        <span className="text-[10px] text-faint">kg</span>
      </div>
      {skipIsolation ? (
        <p className="text-[10px] text-faint">Warm-ups skipped for isolation lifts.</p>
      ) : (
        <ul className="space-y-1">
          {steps.map((s, i) => (
            <li key={i} className="flex items-center justify-between rounded-lg border border-white/[0.045] bg-white/[0.01] px-2 py-1.5">
              <span className="font-mono text-[10px] text-muted">{s.label}</span>
              <span className="font-mono text-[11px] font-medium tabular-nums text-ink">{s.weight} kg × {s.reps}</span>
              <span className="text-[9px] text-faint">rest 60–90s</span>
            </li>
          ))}
          <li className="flex items-center justify-between rounded-lg border border-accent/20 bg-accent/[0.04] px-2 py-1.5">
            <span className="font-mono text-[10px] text-accent">Working</span>
            <span className="font-mono text-[11px] font-medium tabular-nums text-ink">{workingWeight} kg × {workingReps}</span>
            <span className="text-[9px] text-faint">rest 2–3 min</span>
          </li>
        </ul>
      )}
    </div>
  );
}
