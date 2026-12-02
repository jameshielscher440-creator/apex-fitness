"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  WARMUP_BAR_WEIGHTS,
  WARMUP_EQUIPMENT,
  WARMUP_MAX_STEPS,
  autoRampSteps,
  formatWarmupStep,
  normalizeBarWeight,
  type WarmupConfig,
  type WarmupEquipment,
  type WarmupMode,
  type WarmupStep,
} from "@/lib/warmup";

const MODES: Array<{ value: WarmupMode; label: string }> = [
  { value: "none", label: "None" },
  { value: "auto", label: "Auto ramp" },
  { value: "custom", label: "Custom" },
];

const EQUIPMENT_LABELS: Record<WarmupEquipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  machine: "Machine",
  cable: "Cable",
  bodyweight: "Bodyweight",
};

function pillClass(active: boolean, tone: "amber" | "slate" = "slate") {
  return cn(
    "h-7 shrink-0 rounded-md border px-2 font-mono text-[10px] font-medium tabular-nums transition",
    active
      ? tone === "amber"
        ? "border-amber-300/40 bg-amber-300/[0.1] text-amber-200"
        : "border-accent/40 bg-accent/[0.1] text-accent-soft"
      : "border-white/[0.07] bg-white/[0.02] text-faint hover:border-white/[0.12] hover:text-ink",
  );
}

function sanitizeStep(step: WarmupStep): WarmupStep {
  const repsMin = Math.max(1, Math.min(30, Math.round(Number(step.repsMin) || 1)));
  const repsMax = Math.max(repsMin, Math.min(30, Math.round(Number(step.repsMax) || repsMin)));
  return {
    loadPct: Math.max(0, Math.min(0.95, Number(step.loadPct) || 0)),
    repsMin,
    repsMax,
  };
}

export function WarmupEditor({
  config,
  onChange,
  showEquipment = true,
}: {
  config: WarmupConfig;
  onChange: (config: WarmupConfig) => void;
  showEquipment?: boolean;
}) {
  const autoCount =
    config.sets.length >= 2 && config.sets.length <= 4 ? config.sets.length : 3;

  function setMode(mode: WarmupMode) {
    if (mode === config.mode) return;
    if (mode === "none") {
      onChange({ ...config, mode, sets: [] });
      return;
    }
    if (mode === "auto") {
      onChange({ ...config, mode, sets: autoRampSteps(config.equipment, autoCount) });
      return;
    }
    onChange({
      ...config,
      mode,
      sets:
        config.sets.length > 0
          ? config.sets
          : autoRampSteps(config.equipment, autoCount),
    });
  }

  function setEquipment(equipment: WarmupEquipment) {
    const nextSets =
      config.mode === "auto"
        ? autoRampSteps(equipment, autoCount)
        : config.sets;
    onChange({ ...config, equipment, sets: nextSets });
  }

  function updateStep(index: number, patch: Partial<WarmupStep>) {
    onChange({
      ...config,
      mode: "custom",
      sets: config.sets.map((step, stepIndex) =>
        stepIndex === index ? sanitizeStep({ ...step, ...patch }) : step,
      ),
    });
  }

  function addStep() {
    if (config.sets.length >= WARMUP_MAX_STEPS) return;
    const previous = config.sets[config.sets.length - 1];
    const loadPct = previous ? Math.min(0.95, previous.loadPct + 0.1) : 0.5;
    onChange({
      ...config,
      mode: "custom",
      sets: [...config.sets, { loadPct, repsMin: 5, repsMax: 5 }],
    });
  }

  function removeStep(index: number) {
    const sets = config.sets.filter((_, stepIndex) => stepIndex !== index);
    onChange({ ...config, mode: sets.length ? "custom" : "none", sets });
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
          Warm-up
        </span>
        <div className="inline-flex rounded-md border border-white/[0.07] bg-white/[0.02] p-0.5">
          {MODES.map((mode) => (
            <button
              key={mode.value}
              type="button"
              onClick={() => setMode(mode.value)}
              className={cn(
                "rounded px-2 py-1 font-mono text-[9px] font-medium uppercase tracking-wider transition",
                config.mode === mode.value
                  ? "bg-amber-300/[0.12] text-amber-200"
                  : "text-faint hover:text-ink",
              )}
              aria-pressed={config.mode === mode.value}
            >
              {mode.label}
            </button>
          ))}
        </div>
        {config.mode === "auto" ? (
          <div className="flex items-center gap-1">
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    mode: "auto",
                    sets: autoRampSteps(config.equipment, count),
                  })
                }
                className={pillClass(autoCount === count, "amber")}
                aria-label={`${count} warm-up sets`}
              >
                {count}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {config.mode === "none" ? (
        <p className="font-mono text-[9px] uppercase tracking-wider text-faint">
          No warm-up rows — start directly with working sets.
        </p>
      ) : null}

      {config.mode === "auto" ? (
        <div className="flex flex-wrap gap-1.5">
          {config.sets.map((step, index) => (
            <span
              key={`${index}-${step.loadPct}-${step.repsMin}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300/[0.16] bg-amber-300/[0.045] px-2 py-1 font-mono text-[9.5px] tabular-nums text-amber-100/90"
            >
              <span className="text-amber-300/70">W{index + 1}</span>
              {formatWarmupStep(step, config.equipment)}
            </span>
          ))}
        </div>
      ) : null}

      {config.mode === "custom" ? (
        <div className="space-y-1.5">
          {config.sets.map((step, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.018] px-2 py-1.5"
            >
              <span className="w-6 font-mono text-[9px] font-semibold text-amber-300/80">
                W{index + 1}
              </span>
              <label className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={95}
                  step={5}
                  value={Math.round(step.loadPct * 100)}
                  onChange={(event) =>
                    updateStep(index, { loadPct: Number(event.target.value) / 100 })
                  }
                  className="h-7 w-12 rounded border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-amber-300/50"
                  aria-label={`Warm-up ${index + 1} load percent`}
                />
                <span className="font-mono text-[9px] text-faint">%</span>
              </label>
              <span className="font-mono text-[9px] text-faint">×</span>
              <input
                type="number"
                min={1}
                max={30}
                value={step.repsMin}
                onChange={(event) => updateStep(index, { repsMin: Number(event.target.value) })}
                className="h-7 w-9 rounded border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-amber-300/50"
                aria-label={`Warm-up ${index + 1} minimum reps`}
              />
              <span className="font-mono text-[9px] text-faint">–</span>
              <input
                type="number"
                min={1}
                max={30}
                value={step.repsMax}
                onChange={(event) => updateStep(index, { repsMax: Number(event.target.value) })}
                className="h-7 w-9 rounded border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-amber-300/50"
                aria-label={`Warm-up ${index + 1} maximum reps`}
              />
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => removeStep(index)}
                className="grid h-7 w-7 place-items-center rounded text-faint transition hover:bg-rose-400/10 hover:text-rose-300"
                aria-label={`Remove warm-up ${index + 1}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addStep}
            disabled={config.sets.length >= WARMUP_MAX_STEPS}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-white/[0.1] px-2 font-mono text-[9px] uppercase tracking-wider text-faint transition hover:border-amber-300/30 hover:text-amber-200 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
            Add step
          </button>
        </div>
      ) : null}

      {showEquipment && config.mode !== "none" ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
            Mode
          </span>
          {WARMUP_EQUIPMENT.map((equipment) => (
            <button
              key={equipment}
              type="button"
              onClick={() => setEquipment(equipment)}
              className={pillClass(config.equipment === equipment)}
              aria-pressed={config.equipment === equipment}
            >
              {EQUIPMENT_LABELS[equipment]}
            </button>
          ))}
          {config.equipment === "barbell" ? (
            <>
              <span className="mx-1 h-3 w-px bg-white/[0.08]" />
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                Bar
              </span>
              {WARMUP_BAR_WEIGHTS.map((bar) => (
                <button
                  key={bar}
                  type="button"
                  onClick={() => onChange({ ...config, barWeightKg: normalizeBarWeight(bar) })}
                  className={pillClass(config.barWeightKg === bar)}
                  aria-pressed={config.barWeightKg === bar}
                >
                  {bar} kg
                </button>
              ))}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function WarmupCountControl({
  count,
  onChange,
}: {
  count: number;
  onChange: (count: number) => void;
}) {
  return (
    <span className="inline-flex h-7 items-center rounded-md border border-white/[0.07] bg-white/[0.02]">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, count - 1))}
        className="grid h-7 w-7 place-items-center text-faint transition hover:text-ink"
        aria-label="Fewer warm-up sets"
      >
        <Minus className="h-3 w-3" />
      </button>
      <span className="w-6 text-center font-mono text-[10px] tabular-nums text-amber-200">
        {count}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(4, count + 1))}
        className="grid h-7 w-7 place-items-center text-faint transition hover:text-ink"
        aria-label="More warm-up sets"
      >
        <Plus className="h-3 w-3" />
      </button>
    </span>
  );
}
