"use client";

import { useEffect, useState } from "react";
import { Minus, Plus, Scale, TrendingDown } from "lucide-react";
import { useApp } from "./app-provider";
import { Button, Modal, cn } from "./ui";
import { formatDate, todayKey } from "@/lib/nutrition/dates";
import { latestScaleWeight, latestTrendWeight } from "@/lib/nutrition/nutrition";
import { displayToKg, formatKg, kgToDisplay, round } from "@/lib/nutrition/format";

export function WeighInSheet({
  open,
  onClose,
  date = todayKey(),
}: {
  open: boolean;
  onClose: () => void;
  date?: string;
}) {
  const { state, saveWeighIn, toast } = useApp();
  const unit = state.profile.unitPreference;
  const existing = state.weighIns.find((weighIn) => weighIn.date === date);
  const [weight, setWeight] = useState("");
  const trend = latestTrendWeight(state.weighIns);
  const scale = latestScaleWeight(state.weighIns);

  useEffect(() => {
    if (!open) return;
    setWeight(existing ? String(round(kgToDisplay(existing.weightKg, unit), 1)) : "");
  }, [open, existing, unit]);

  const numericWeight = Number.parseFloat(weight);
  const weightKg = Number.isFinite(numericWeight) ? displayToKg(numericWeight, unit) : 0;
  const valid = weightKg > 25 && weightKg < 400;

  function adjust(delta: number) {
    const current = Number.isFinite(numericWeight) ? numericWeight : 0;
    setWeight(String(round(Math.max(0, current + delta), 1)));
  }

  function submit() {
    if (!valid) return;
    saveWeighIn(date, round(weightKg, 2));
    toast(
      existing ? "Weigh-in updated" : "Weigh-in logged",
      `${formatKg(weightKg, unit)} on ${formatDate(date, "EEEE, MMM d")}`,
    );
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? "Update weigh-in" : "Daily weigh-in"}
      subtitle={`${formatDate(date, "EEEE, MMMM d")} · one data point, not a verdict.`}
      size="sm"
      footer={
        <Button className="w-full" size="lg" onClick={submit} disabled={!valid}>
          <Scale className="h-4 w-4" />
          {existing ? "Update weight" : "Save weigh-in"}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0f1216] p-5 card-glow">
          <div className="relative z-10 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => adjust(-0.1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.035] text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100"
              aria-label="Decrease by 0.1"
            >
              <Minus className="h-4 w-4" />
            </button>
            <div className="relative">
              <input
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                type="number"
                step="0.1"
                min="0"
                placeholder="00.0"
                autoFocus
                aria-label={`Body weight in ${unit}`}
                className="input-no-spinner w-[150px] border-0 bg-transparent p-0 text-center font-mono text-[48px] font-medium leading-none tracking-[-0.06em] text-zinc-50 tabular outline-none placeholder:text-zinc-800"
              />
              <span className="absolute -right-1 bottom-1.5 text-xs font-medium text-zinc-600">{unit}</span>
            </div>
            <button
              type="button"
              onClick={() => adjust(0.1)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.035] text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-100"
              aria-label="Increase by 0.1"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <div className="relative z-10 mt-4 flex items-center justify-center gap-2 text-[10px] text-zinc-600">
            <TrendingDown className="h-3.5 w-3.5 text-emerald-400/70" />
            Trend weight {formatKg(trend, unit)}
            {scale ? <span className="text-zinc-700">· last scale {formatKg(scale, unit)}</span> : null}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-white/[0.018] px-3.5 py-3">
          <p className="text-[11px] leading-relaxed text-zinc-500">
            Weigh in under similar conditions — after waking, after the bathroom, before food or water.
            Trendline smooths the daily noise so you can focus on the direction of travel.
          </p>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] px-3.5 py-2.5">
          <span className="text-[11px] text-zinc-500">Logging for</span>
          <span className="text-[11px] font-medium text-zinc-300">{formatDate(date, "MMM d, yyyy")}</span>
        </div>

        <div className="flex justify-center gap-4 text-[10px] text-zinc-600">
          {unit === "kg" ? "Using kilograms" : "Using pounds"}
          <span className={cn("h-3.5 w-px bg-white/10")} />
          Unit can be changed in Coach
        </div>
      </div>
    </Modal>
  );
}
