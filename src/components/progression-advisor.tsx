"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, TrendingDown, TrendingUp } from "lucide-react";
import { fetchExerciseProgress } from "@/app/actions";
import type { ExerciseProgressData } from "@/lib/types";

export function ProgressionAdvisor({ exerciseId }: { exerciseId: string | null }) {
  const [data, setData] = useState<ExerciseProgressData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!exerciseId) return;
    let active = true;
    setLoading(true);
    fetchExerciseProgress(exerciseId).then((result) => {
      if (!active) return;
      setData(result);
      setLoading(false);
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [exerciseId]);

  if (!exerciseId) return null;
  if (loading) return <div className="card p-4 text-[11px] text-faint">Loading progression…</div>;
  if (!data || data.points.length < 2) return <div className="card p-4 text-[11px] text-faint">Log at least two sessions for progression advice.</div>;

  const latest = data.points[data.points.length - 1];
  const prev = data.points[data.points.length - 2];
  const e1rmDelta = latest.e1rm - prev.e1rm;
  const stalled = e1rmDelta <= 0.5;
  const improved = e1rmDelta > 1;
  const rpeHigh = latest.topReps <= 5; // crude proxy for high intensity

  const suggestions: string[] = [];
  if (stalled) {
    suggestions.push("Stall detected: repeat the same weight and chase +1 rep per set before increasing load.");
    suggestions.push("Check RIR: if sets were at RPE 9.5–10, reduce load 2.5–5% or trim 1 set.");
    suggestions.push("Consider a joint-friendly swap if discomfort or form breakdown is limiting progress.");
  } else if (improved) {
    suggestions.push("Progress is moving up. Keep the plan and add 2.5 kg when all sets hit the top of the rep range.");
  } else {
    suggestions.push("Small progress. Keep effort at RPE 8–9 and aim for +1 rep on at least one set.");
  }
  if (rpeHigh) suggestions.push("Low-rep heavy sets carry high fatigue—ensure 2–3 min rest and good sleep.");
  suggestions.push("Deload if 3+ weeks of rising RPE with flat e1RM, poor sleep, or soreness.");

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-3 flex items-center gap-2">
        <span className={`grid h-8 w-8 place-items-center rounded-lg border ${stalled ? "border-amber-300/20 bg-amber-300/[0.07] text-amber-200" : "border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"}`}>
          {stalled ? <AlertTriangle className="h-4 w-4" /> : improved ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
        </span>
        <div>
          <p className="eyebrow">Progression advisor</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">{data.exerciseName}</h3>
        </div>
      </div>
      <p className="font-mono text-[11px] text-muted">
        Latest e1RM {latest.e1rm} kg vs previous {prev.e1rm} kg ({e1rmDelta >= 0 ? "+" : ""}{e1rmDelta.toFixed(1)}).
      </p>
      <ul className="mt-3 space-y-1.5">
        {suggestions.map((s, i) => <li key={i} className="text-[10.5px] leading-relaxed text-muted">• {s}</li>)}
      </ul>
    </div>
  );
}
