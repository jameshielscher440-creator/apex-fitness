"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";

export function RestTimerTool() {
  const [seconds, setSeconds] = useState(90);
  const [remaining, setRemaining] = useState(90);
  const [running, setRunning] = useState(false);
  const ref = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [running]);

  useEffect(() => { if (remaining === 0) setRunning(false); }, [remaining]);

  function setPreset(s: number) { setSeconds(s); setRemaining(s); setRunning(false); }
  function startPause() { if (remaining === 0) setRemaining(seconds); setRunning((r) => !r); }
  function reset() { setRunning(false); setRemaining(seconds); }

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Timer className="h-4 w-4" /></span><div><p className="eyebrow">Rest timer</p><h3 className="mt-0.5 text-[13px] font-semibold text-ink">Quick presets + controls</h3></div></div>
      <div className="flex flex-wrap gap-1.5">{[60, 90, 120, 150, 180, 240].map((s) => <button key={s} type="button" onClick={() => setPreset(s)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${seconds === s ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>{s}s</button>)}</div>
      <p className="my-4 font-mono text-[40px] font-semibold tabular-nums text-ink">{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</p>
      <div className="flex gap-2">
        <button type="button" onClick={startPause} className="btn-primary h-10 flex-1 text-xs">{running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{running ? "Pause" : "Start"}</button>
        <button type="button" onClick={reset} className="btn-secondary h-10 px-4 text-xs"><RotateCcw className="h-3.5 w-3.5" />Reset</button>
      </div>
    </div>
  );
}
