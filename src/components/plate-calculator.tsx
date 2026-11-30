"use client";

import { useMemo, useState } from "react";
import { Calculator } from "lucide-react";
import { calculatePlates } from "@/lib/plates";
import { loadFocusProfile } from "@/lib/focus";
import { cn } from "@/lib/utils";

export function PlateCalculator() {
  const profile = loadFocusProfile();
  const [target, setTarget] = useState(100);
  const [bar, setBar] = useState(profile.barWeightKg);
  const [increments, setIncrements] = useState(profile.plateIncrementsKg.join(","));
  const [unit, setUnit] = useState<"kg" | "lb">("kg");

  const plates = useMemo(() => {
    const incs = increments.split(",").map((x) => Number(x.trim())).filter((x) => x > 0);
    return calculatePlates(target, bar, incs);
  }, [target, bar, increments]);

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Calculator className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">Plate calculator</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Exact plates per side</h3>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="eyebrow mb-1.5 block">Target</label>
          <input type="number" value={target} onChange={(e) => setTarget(Number(e.target.value) || 0)} className="field h-9 text-[11px]" />
        </div>
        <div>
          <label className="eyebrow mb-1.5 block">Bar</label>
          <input type="number" value={bar} onChange={(e) => setBar(Number(e.target.value) || 0)} className="field h-9 text-[11px]" />
        </div>
        <div>
          <label className="eyebrow mb-1.5 block">Unit</label>
          <select value={unit} onChange={(e) => setUnit(e.target.value as "kg" | "lb")} className="field h-9 text-[11px] appearance-none">
            <option value="kg">kg</option>
            <option value="lb">lb</option>
          </select>
        </div>
      </div>

      <div className="mt-3">
        <label className="eyebrow mb-1.5 block">Plate increments (comma separated)</label>
        <input value={increments} onChange={(e) => setIncrements(e.target.value)} className="field h-9 text-[11px]" />
      </div>

      <div className="mt-4 rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
        <p className="font-mono text-[10px] text-muted">Per side</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {plates.perSide.length === 0 ? <span className="text-[10px] text-faint">No plates needed</span> : plates.perSide.map((p) => (
            <span key={p.weight} className="rounded-lg border border-accent/20 bg-accent/[0.07] px-2 py-1 font-mono text-[11px] text-accent">
              {p.count} × {p.weight}
            </span>
          ))}
        </div>
        <p className="mt-3 font-mono text-[11px] text-ink">Total: {plates.total} {unit}</p>
        {plates.remainder > 0 ? <p className="mt-1 text-[10px] text-amber-200/80">Remainder {plates.remainder} {unit} cannot be made with current increments.</p> : null}
      </div>
    </div>
  );
}
