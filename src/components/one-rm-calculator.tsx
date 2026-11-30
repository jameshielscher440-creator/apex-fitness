"use client";

import { useMemo, useState } from "react";
import { Calculator, TrendingUp } from "lucide-react";
import { epley1RM } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function OneRmCalculator() {
  const [weight, setWeight] = useState(80);
  const [reps, setReps] = useState(8);
  const e1rm = useMemo(() => epley1RM(weight, reps), [weight, reps]);
  const table = useMemo(() => {
    const out: { reps: number; weight: number }[] = [];
    for (let r = 1; r <= 12; r++) {
      out.push({ reps: r, weight: Math.round((e1rm / (1 + r / 30)) * 10) / 10 });
    }
    return out;
  }, [e1rm]);

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><TrendingUp className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">1RM calculator</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Epley estimate + rep table</h3>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="eyebrow mb-1.5 block">Weight</label>
          <input type="number" value={weight} onChange={(e) => setWeight(Number(e.target.value) || 0)} className="field h-9 text-[11px]" />
        </div>
        <div>
          <label className="eyebrow mb-1.5 block">Reps</label>
          <input type="number" value={reps} onChange={(e) => setReps(Number(e.target.value) || 1)} className="field h-9 text-[11px]" />
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-accent/20 bg-accent/[0.05] p-3">
        <p className="font-mono text-[9px] uppercase tracking-wider text-faint">Estimated 1RM</p>
        <p className="mt-1 font-mono text-[28px] font-semibold tabular-nums text-ink">{e1rm.toFixed(1)} kg</p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {table.map((row) => (
          <div key={row.reps} className="rounded-lg border border-white/[0.045] bg-white/[0.01] px-2 py-1.5 text-center">
            <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{row.reps} reps</p>
            <p className="font-mono text-[11px] font-medium tabular-nums text-ink">{row.weight} kg</p>
          </div>
        ))}
      </div>
    </div>
  );
}
