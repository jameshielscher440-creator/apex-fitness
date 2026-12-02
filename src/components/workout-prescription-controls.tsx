"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn, formatRpe } from "@/lib/utils";

export interface PrescriptionValue {
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
}

const REP_PRESETS: Array<[number, number]> = [
  [6, 8],
  [8, 10],
  [10, 12],
  [12, 15],
];

const RPE_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: "7", min: 7, max: 7 },
  { label: "8", min: 8, max: 8 },
  { label: "8–9", min: 8, max: 9 },
  { label: "9", min: 9, max: 9 },
  { label: "9–10", min: 9, max: 10 },
  { label: "10", min: 10, max: 10 },
];

const REST_PRESETS = [60, 90, 120, 180, 240];

function pillClass(active: boolean) {
  return cn(
    "h-7 shrink-0 rounded-md border px-2 font-mono text-[10px] font-medium tabular-nums transition",
    active
      ? "border-accent/40 bg-accent/[0.1] text-accent-soft"
      : "border-white/[0.07] bg-white/[0.02] text-faint hover:border-white/[0.12] hover:text-ink",
  );
}

function Group({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="mb-1 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
        {label}
      </p>
      {children}
    </div>
  );
}

function restLabel(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
}

export function PrescriptionControls({
  value,
  onChange,
  compact = false,
}: {
  value: PrescriptionValue;
  onChange: (patch: Partial<PrescriptionValue>) => void;
  compact?: boolean;
}) {
  const [customReps, setCustomReps] = useState(
    () => !REP_PRESETS.some(([min, max]) => min === value.repsMin && max === value.repsMax),
  );
  const [customRest, setCustomRest] = useState(
    () => !REST_PRESETS.includes(value.restSeconds),
  );
  const [rir, setRir] = useState(false);

  const repsActive = (min: number, max: number) =>
    value.repsMin === min && value.repsMax === max;
  const rpeActive = (min: number, max: number) =>
    value.rpeMin === min && value.rpeMax === max;

  return (
    <div
      className={cn(
        "grid gap-x-3 gap-y-2.5",
        compact
          ? "grid-cols-2 sm:grid-cols-[92px_1fr_1fr]"
          : "grid-cols-2 sm:grid-cols-[96px_1fr_1fr]",
      )}
    >
      <Group label="Working sets">
        <div className="inline-flex h-7 items-center rounded-md border border-white/[0.07] bg-white/[0.02]">
          <button
            type="button"
            onClick={() => onChange({ targetSets: Math.max(1, value.targetSets - 1) })}
            disabled={value.targetSets <= 1}
            className="grid h-7 w-7 place-items-center text-faint transition hover:text-ink disabled:opacity-30"
            aria-label="Decrease working sets"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="w-6 text-center font-mono text-[11px] font-semibold tabular-nums text-ink">
            {value.targetSets}
          </span>
          <button
            type="button"
            onClick={() => onChange({ targetSets: Math.min(6, value.targetSets + 1) })}
            disabled={value.targetSets >= 6}
            className="grid h-7 w-7 place-items-center text-faint transition hover:text-ink disabled:opacity-30"
            aria-label="Increase working sets"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </Group>

      <Group label="Rep range">
        <div className="flex flex-wrap items-center gap-1">
          {REP_PRESETS.map(([min, max]) => (
            <button
              key={`${min}-${max}`}
              type="button"
              onClick={() => {
                setCustomReps(false);
                onChange({ repsMin: min, repsMax: max });
              }}
              className={pillClass(repsActive(min, max))}
              aria-pressed={repsActive(min, max)}
            >
              {min}–{max}
            </button>
          ))}
          {customReps ? (
            <span className="inline-flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={50}
                value={value.repsMin}
                onChange={(event) => onChange({ repsMin: Number(event.target.value) })}
                className="h-7 w-10 rounded-md border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-accent/50"
                aria-label="Minimum reps"
              />
              <span className="text-[10px] text-faint">–</span>
              <input
                type="number"
                min={1}
                max={50}
                value={value.repsMax}
                onChange={(event) => onChange({ repsMax: Number(event.target.value) })}
                className="h-7 w-10 rounded-md border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-accent/50"
                aria-label="Maximum reps"
              />
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setCustomReps(true)}
              className={cn(pillClass(false), "w-7 px-0")}
              aria-label="Custom rep range"
            >
              <Plus className="h-3 w-3" />
            </button>
          )}
        </div>
      </Group>

      <Group label={rir ? "RIR target" : "RPE target"}>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setRir((current) => !current)}
            className={cn(pillClass(false), "w-8 px-0 text-[8px] uppercase tracking-wider")}
            aria-label="Toggle RPE or RIR display"
            title="Toggle RPE / RIR"
          >
            {rir ? "RIR" : "RPE"}
          </button>
          {RPE_PRESETS.map((preset) => {
            const label = rir
              ? preset.min === preset.max
                ? String(10 - preset.min)
                : `${10 - preset.max}–${10 - preset.min}`
              : preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange({ rpeMin: preset.min, rpeMax: preset.max })}
                className={pillClass(rpeActive(preset.min, preset.max))}
                aria-pressed={rpeActive(preset.min, preset.max)}
                title={preset.min === preset.max ? `RPE ${preset.label}` : `RPE ${preset.label}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </Group>

      <Group label="Rest" className="col-span-2 sm:col-span-3">
        <div className="flex flex-wrap items-center gap-1">
          {REST_PRESETS.map((seconds) => (
            <button
              key={seconds}
              type="button"
              onClick={() => {
                setCustomRest(false);
                onChange({ restSeconds: seconds });
              }}
              className={pillClass(value.restSeconds === seconds)}
              aria-pressed={value.restSeconds === seconds}
            >
              {restLabel(seconds)}
            </button>
          ))}
          {customRest ? (
            <span className="inline-flex items-center gap-1">
              <input
                type="number"
                min={15}
                max={600}
                step={15}
                value={value.restSeconds}
                onChange={(event) => onChange({ restSeconds: Number(event.target.value) })}
                className="h-7 w-12 rounded-md border border-white/[0.07] bg-[#0f1217] px-1 text-center font-mono text-[10px] tabular-nums text-ink outline-none focus:border-accent/50"
                aria-label="Custom rest seconds"
              />
              <span className="text-[9px] text-faint">s</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setCustomRest(true)}
              className={cn(pillClass(false), "w-7 px-0")}
              aria-label="Custom rest"
            >
              <Plus className="h-3 w-3" />
            </button>
          )}
        </div>
      </Group>
    </div>
  );
}

export function prescriptionSummary(value: PrescriptionValue) {
  return `${value.targetSets} × ${value.repsMin}–${value.repsMax} @ RPE ${formatRpe(
    value.rpeMin,
  )}–${formatRpe(value.rpeMax)} · ${restLabel(value.restSeconds)} rest`;
}

export function RestLabel({ seconds }: { seconds: number }) {
  return <>{restLabel(seconds)}</>;
}
