"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight, ChevronDown, Info, Sparkles } from "lucide-react";
import { SWAP_CATALOG, swapsFor, type SwapOption } from "@/lib/exercise-swaps";
import type { ActiveSessionData } from "@/lib/types";
import { cn } from "@/lib/utils";

const PUSH = ["Chest", "Shoulders", "Triceps"];
const PULL = ["Back", "Biceps"];
const QUADS = ["Quads"];
const HAMS = ["Hamstrings"];

function countMuscles(exercises: ActiveSessionData["exercises"], groups: string[]) {
  return exercises.filter((e) => groups.includes(e.muscleGroup)).length;
}

export function ExerciseAudit({ session }: { session: ActiveSessionData }) {
  const [open, setOpen] = useState(false);

  const audit = useMemo(() => {
    const exs = session.exercises;
    const push = countMuscles(exs, PUSH);
    const pull = countMuscles(exs, PULL);
    const quads = countMuscles(exs, QUADS);
    const hams = countMuscles(exs, HAMS);
    const flags: Array<{ title: string; detail: string }> = [];

    if (push > 0 && pull === 0) flags.push({ title: "Push without pull", detail: `${push} push exercise(s), no pull. Consider adding a row/lat/pull for push/pull balance.` });
    if (pull > 0 && push === 0) flags.push({ title: "Pull without push", detail: `${pull} pull exercise(s), no push. Consider adding a press/fly.` });
    if (push >= 2 && pull === 0) flags.push({ title: "Push-heavy session", detail: "Multiple push movements; add pulling volume." });
    if (pull >= 2 && push === 0) flags.push({ title: "Pull-heavy session", detail: "Multiple pull movements; add pushing volume." });
    if (quads > 0 && hams === 0) flags.push({ title: "Quads without hamstrings", detail: "Add a hinge or knee-flexion exercise (RDL, leg curl) for posterior balance." });
    if (hams > 0 && quads === 0) flags.push({ title: "Hamstrings without quads", detail: "Add a knee-extension exercise (leg press, squat, extension) for knee-extension balance." });

    const suggestions: Array<{ exercise: string; options: SwapOption[]; reason: string }> = exs.map((e) => ({
      exercise: e.name,
      options: swapsFor(e.name, 4),
      reason: suggestReason(e),
    }));

    return { push, pull, quads, hams, flags, suggestions };
  }, [session.exercises]);

  return (
    <section className="mx-4 mt-4 rounded-2xl border border-white/[0.07] bg-panel/80 p-4 sm:mx-6 sm:p-5 lg:mx-10">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-left" aria-expanded={open}>
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Sparkles className="h-4 w-4" /></span>
          <div>
            <p className="eyebrow">Exercise audit</p>
            <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Balance & swap suggestions</h3>
          </div>
        </div>
        <ChevronDown className={cn("h-4 w-4 text-faint transition", open && "rotate-180")} />
      </button>

      <p className="mt-2 text-[11px] text-muted">
        Push {audit.push} · Pull {audit.pull} · Quads {audit.quads} · Hamstrings {audit.hams}
      </p>

      {audit.flags.length > 0 ? (
        <div className="mt-3 space-y-1.5">
          {audit.flags.map((flag) => (
            <div key={flag.title} className="flex items-start gap-2 rounded-lg border border-amber-300/15 bg-amber-300/[0.04] px-2.5 py-2 text-[10.5px] leading-relaxed text-amber-100/85">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-amber-300/70" />
              <span><span className="font-semibold">{flag.title}:</span> {flag.detail}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-[10.5px] text-emerald-200/80">No obvious imbalance flagged. Nice balance.</p>
      )}

      {open ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {audit.suggestions.map((s) => (
            <div key={s.exercise} className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
              <p className="text-[11px] font-semibold text-ink">{s.exercise}</p>
              <p className="mt-0.5 text-[9.5px] text-faint">{s.reason}</p>
              <p className="mt-2 flex items-center gap-1.5 font-mono text-[8.5px] uppercase tracking-wider text-muted"><ArrowLeftRight className="h-3 w-3" /> Alternatives</p>
              <ul className="mt-1.5 space-y-1">
                {s.options.map((opt) => (
                  <li key={opt.name} className="rounded-lg border border-white/[0.045] bg-white/[0.01] px-2 py-1.5">
                    <p className="text-[10.5px] font-medium text-ink">{opt.name}</p>
                    <p className="mt-0.5 text-[9px] text-faint">
                      {opt.movementPattern} · {opt.stretchBias} · {opt.jointComfort.join(", ")}
                    </p>
                    {opt.note ? <p className="mt-0.5 text-[9px] text-muted">{opt.note}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-3 sm:col-span-2">
            <p className="font-mono text-[8.5px] uppercase tracking-wider text-muted">Catalog</p>
            <p className="mt-1 text-[10px] text-faint">{SWAP_CATALOG.length} categorized swaps by movement pattern, joint comfort, and stretch bias. Suggestions only — nothing forces a swap.</p>
          </div>
        </div>
      ) : null}

      <p className="mt-3 text-[9.5px] text-faint">Suggestions are optional. No changes are forced.</p>
    </section>
  );
}

function suggestReason(e: ActiveSessionData["exercises"][number]) {
  const name = e.name.toLowerCase();
  if (name.includes("pressdown") || name.includes("extension")) return "Pair with a long-head-stretch variation (e.g. overhead triceps extension) or a peak-contraction variant.";
  if (name.includes("row") || name.includes("pulldown") || name.includes("pull-up")) return "Chest-supported/lower-back-friendly options available.";
  if (name.includes("squat") || name.includes("leg press")) return "Knee-friendly and lower-back-friendly variants available.";
  if (name.includes("deadlift") || name.includes("rdl")) return "Knee-friendly hinge + hamstring stretch options.";
  if (name.includes("curl")) return "Elbow-friendly + stretch-bias variants.";
  return "Movement-pattern, joint-comfort, and stretch-bias alternatives.";
}

