import { roundToIncrement } from "@/lib/utils";

export const WARMUP_MODES = ["none", "auto", "custom"] as const;
export type WarmupMode = (typeof WARMUP_MODES)[number];

export const WARMUP_EQUIPMENT = [
  "barbell",
  "dumbbell",
  "machine",
  "cable",
  "bodyweight",
] as const;
export type WarmupEquipment = (typeof WARMUP_EQUIPMENT)[number];

export const WARMUP_BAR_WEIGHTS = [15, 20] as const;
export const WARMUP_MAX_STEPS = 6;

export interface WarmupStep {
  /** 0 = bar / bodyweight / light implement; otherwise fraction of working weight. */
  loadPct: number;
  repsMin: number;
  repsMax: number;
}

export interface WarmupConfig {
  mode: WarmupMode;
  equipment: WarmupEquipment;
  barWeightKg: number;
  sets: WarmupStep[];
}

export interface WarmupExerciseLike {
  name: string;
  equipment: string;
  movementPattern?: string | null;
  muscleGroup?: string | null;
}

const ISOLATION_PATTERN =
  /curl|extension|raise|fly|flye|pushdown|kickback|crunch|calf|shrug|face pull|pec deck|pull-through|adduction|abduction|rollout|dead bug|plank|pallof/i;
const COMPOUND_PATTERN =
  /squat|deadlift|rdl|romanian|bench|press|row|pull-?up|chin-?up|dip|lunge|hip thrust|leg press|hack|clean|snatch|good morning|split squat|step-?up/i;

export function equipmentModeFor(equipment: string): WarmupEquipment {
  const value = equipment.toLowerCase();
  if (value.includes("barbell") || value.includes("ez-bar") || value.includes("trap bar")) {
    return "barbell";
  }
  if (value.includes("dumbbell")) return "dumbbell";
  if (value.includes("cable")) return "cable";
  if (value.includes("bodyweight") || value.includes("body weight")) return "bodyweight";
  return "machine";
}

export function isCompoundExercise(exercise: WarmupExerciseLike): boolean {
  const pattern = (exercise.movementPattern ?? "").toLowerCase();
  if (pattern.includes("isolation")) return false;
  if (
    pattern.includes("squat") ||
    pattern.includes("hinge") ||
    pattern.includes("push") ||
    pattern.includes("pull")
  ) {
    return true;
  }
  if (ISOLATION_PATTERN.test(exercise.name)) return false;
  if (COMPOUND_PATTERN.test(exercise.name)) return true;
  return false;
}

export function autoRampSteps(
  equipment: WarmupEquipment,
  setCount: number,
): WarmupStep[] {
  const count = Math.max(2, Math.min(4, Math.round(setCount)));
  if (equipment === "barbell") {
    if (count === 2) {
      return [
        { loadPct: 0, repsMin: 8, repsMax: 8 },
        { loadPct: 0.7, repsMin: 3, repsMax: 3 },
      ];
    }
    if (count === 3) {
      return [
        { loadPct: 0, repsMin: 8, repsMax: 8 },
        { loadPct: 0.5, repsMin: 5, repsMax: 5 },
        { loadPct: 0.7, repsMin: 3, repsMax: 3 },
      ];
    }
    return [
      { loadPct: 0, repsMin: 8, repsMax: 8 },
      { loadPct: 0.5, repsMin: 5, repsMax: 5 },
      { loadPct: 0.7, repsMin: 3, repsMax: 3 },
      { loadPct: 0.85, repsMin: 1, repsMax: 2 },
    ];
  }

  if (equipment === "bodyweight") {
    if (count === 2) {
      return [
        { loadPct: 0, repsMin: 10, repsMax: 12 },
        { loadPct: 0, repsMin: 5, repsMax: 6 },
      ];
    }
    if (count === 3) {
      return [
        { loadPct: 0, repsMin: 10, repsMax: 12 },
        { loadPct: 0, repsMin: 8, repsMax: 10 },
        { loadPct: 0, repsMin: 5, repsMax: 6 },
      ];
    }
    return [
      { loadPct: 0, repsMin: 12, repsMax: 15 },
      { loadPct: 0, repsMin: 10, repsMax: 12 },
      { loadPct: 0, repsMin: 8, repsMax: 10 },
      { loadPct: 0, repsMin: 5, repsMax: 6 },
    ];
  }

  if (count === 2) {
    return [
      { loadPct: 0.5, repsMin: 8, repsMax: 10 },
      { loadPct: 0.7, repsMin: 5, repsMax: 6 },
    ];
  }
  if (count === 3) {
    return [
      { loadPct: 0.5, repsMin: 8, repsMax: 10 },
      { loadPct: 0.7, repsMin: 5, repsMax: 6 },
      { loadPct: 0.85, repsMin: 2, repsMax: 3 },
    ];
  }
  return [
    { loadPct: 0.4, repsMin: 10, repsMax: 12 },
    { loadPct: 0.55, repsMin: 6, repsMax: 8 },
    { loadPct: 0.7, repsMin: 4, repsMax: 6 },
    { loadPct: 0.85, repsMin: 2, repsMax: 3 },
  ];
}

export function defaultWarmupFor(
  exercise: WarmupExerciseLike,
  isFirst: boolean,
  barWeightKg = 20,
): WarmupConfig {
  const equipment = equipmentModeFor(exercise.equipment);
  const bar = normalizeBarWeight(barWeightKg);
  if (isCompoundExercise(exercise)) {
    return {
      mode: "auto",
      equipment,
      barWeightKg: bar,
      sets: autoRampSteps(equipment, isFirst ? 4 : 3),
    };
  }
  if (isFirst) {
    return {
      mode: "custom",
      equipment,
      barWeightKg: bar,
      sets: [
        {
          loadPct: equipment === "bodyweight" ? 0 : 0.5,
          repsMin: 10,
          repsMax: 12,
        },
      ],
    };
  }
  return { mode: "none", equipment, barWeightKg: bar, sets: [] };
}

export function normalizeBarWeight(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 20;
  const rounded = Math.round(numeric * 2) / 2;
  return Math.max(5, Math.min(50, rounded));
}

function sanitizeStep(input: unknown): WarmupStep | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Partial<WarmupStep>;
  const loadPct = Number(raw.loadPct);
  let repsMin = Math.round(Number(raw.repsMin));
  let repsMax = Math.round(Number(raw.repsMax));
  if (!Number.isFinite(loadPct)) return null;
  if (!Number.isFinite(repsMin) || repsMin < 1) repsMin = 8;
  if (!Number.isFinite(repsMax) || repsMax < 1) repsMax = repsMin;
  repsMin = Math.max(1, Math.min(30, repsMin));
  repsMax = Math.max(repsMin, Math.min(30, repsMax));
  return {
    loadPct: Math.max(0, Math.min(0.95, loadPct)),
    repsMin,
    repsMax,
  };
}

export function sanitizeWarmupConfig(
  input: unknown,
  fallback: WarmupConfig,
): WarmupConfig {
  const source =
    input && typeof input === "object" ? (input as Partial<WarmupConfig>) : {};
  const mode = WARMUP_MODES.includes(source.mode as WarmupMode)
    ? (source.mode as WarmupMode)
    : fallback.mode;
  const equipment = WARMUP_EQUIPMENT.includes(source.equipment as WarmupEquipment)
    ? (source.equipment as WarmupEquipment)
    : fallback.equipment;
  const barWeightKg = normalizeBarWeight(
    source.barWeightKg ?? fallback.barWeightKg,
  );
  const sourceSets = Array.isArray(source.sets) ? source.sets : fallback.sets;
  const sets = sourceSets
    .slice(0, WARMUP_MAX_STEPS)
    .map(sanitizeStep)
    .filter((step): step is WarmupStep => Boolean(step));

  if (mode === "none") {
    return { mode, equipment, barWeightKg, sets: [] };
  }
  if (mode === "auto") {
    const count = sets.length >= 2 && sets.length <= 4 ? sets.length : 3;
    return {
      mode,
      equipment,
      barWeightKg,
      sets: autoRampSteps(equipment, count),
    };
  }
  if (sets.length === 0) {
    return { mode: "none", equipment, barWeightKg, sets: [] };
  }
  return { mode, equipment, barWeightKg, sets };
}

export function resolveWarmupWeight(
  step: WarmupStep,
  workingWeight: number,
  config: WarmupConfig,
): number | null {
  if (config.equipment === "bodyweight") return 0;
  if (step.loadPct === 0) {
    return config.equipment === "barbell" ? config.barWeightKg : 0;
  }
  if (!Number.isFinite(workingWeight) || workingWeight <= 0) return null;
  let weight = roundToIncrement(workingWeight * step.loadPct, 2.5);
  if (weight >= workingWeight) {
    weight = Math.max(0, roundToIncrement(workingWeight - 2.5, 2.5));
  }
  return Math.max(0, weight);
}

export function warmupRestSeconds(
  step: WarmupStep,
  equipment: WarmupEquipment,
): number {
  if (equipment === "bodyweight") return 60;
  return step.loadPct > 0.5 ? 90 : 60;
}

export function formatWarmupLoad(
  step: WarmupStep,
  equipment: WarmupEquipment,
): string {
  if (step.loadPct <= 0) {
    if (equipment === "barbell") return "Bar";
    if (equipment === "bodyweight") return "BW";
    return "Light";
  }
  return `${Math.round(step.loadPct * 100)}%`;
}

export function formatWarmupStep(
  step: WarmupStep,
  equipment: WarmupEquipment,
): string {
  const reps =
    step.repsMin === step.repsMax
      ? String(step.repsMin)
      : `${step.repsMin}–${step.repsMax}`;
  return `${formatWarmupLoad(step, equipment)} × ${reps}`;
}

export function warmupPrescription(config: WarmupConfig): string[] {
  return config.sets.map(
    (step) => `W${config.sets.indexOf(step) + 1}: ${formatWarmupStep(step, config.equipment)}`,
  );
}

export function countWarmupSets(
  rows: Array<{ warmup?: WarmupConfig | null }>,
): number {
  return rows.reduce((sum, row) => {
    if (!row.warmup || row.warmup.mode === "none") return sum;
    return sum + row.warmup.sets.length;
  }, 0);
}
