export type ThemeMode = "dark" | "light" | "system";
export type AccentColor = "cyan" | "emerald" | "amber" | "violet" | "monochrome";
export type Density = "comfortable" | "compact";
export type EffortScale = "rir" | "rpe";
export type WeightUnit = "kg" | "lb";
export type MeasurementUnit = "cm" | "in";
export type EnergyUnit = "kcal" | "kJ";
export type WarmupProtocol = "off" | "quick2" | "standard3" | "heavy4";
export type GoalMode = "lean-bulk" | "maintain" | "cut" | "recomp";
export type MacroPreset = "high-protein" | "balanced" | "lower-carb" | "custom";

export interface GymProfile {
  id: string;
  name: string;
  barWeightKg: number;
  plates: number[];
  equipment: string[];
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentColor;
  density: Density;
  wakeLock: boolean;
  keypad: boolean;
  weightUnit: WeightUnit;
  measurementUnit: MeasurementUnit;
  energyUnit: EnergyUnit;
  barWeightKg: number;
  plates: number[];
  effortScale: EffortScale;
  autoProgression: boolean;
  warmupProtocol: WarmupProtocol;
  autoStartRest: boolean;
  restSound: boolean;
  restVibration: boolean;
  adaptiveExpenditure: boolean;
  goalMode: GoalMode;
  weeklyRatePct: number;
  macroPreset: MacroPreset;
  gymProfiles: GymProfile[];
  activeGymProfileId: string;
  updatedAt: string;
}

export const SETTINGS_STORAGE_KEY = "apex.settings.v1";
export const SETTINGS_EVENT = "apex:settings-changed";

export const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export const DEFAULT_GYM_PROFILES: GymProfile[] = [
  {
    id: "main",
    name: "Main Gym",
    barWeightKg: 20,
    plates: DEFAULT_PLATES,
    equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight"],
  },
  {
    id: "home",
    name: "Home Gym",
    barWeightKg: 20,
    plates: [20, 15, 10, 5, 2.5, 1.25],
    equipment: ["dumbbell", "bodyweight", "machine"],
  },
  {
    id: "travel",
    name: "Travel",
    barWeightKg: 15,
    plates: [10, 5, 2.5, 1.25],
    equipment: ["bodyweight", "dumbbell", "cable"],
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  accent: "cyan",
  density: "comfortable",
  wakeLock: true,
  keypad: true,
  weightUnit: "kg",
  measurementUnit: "cm",
  energyUnit: "kcal",
  barWeightKg: 20,
  plates: DEFAULT_PLATES,
  effortScale: "rir",
  autoProgression: true,
  warmupProtocol: "standard3",
  autoStartRest: true,
  restSound: true,
  restVibration: true,
  adaptiveExpenditure: false,
  goalMode: "maintain",
  weeklyRatePct: 0.5,
  macroPreset: "high-protein",
  gymProfiles: DEFAULT_GYM_PROFILES,
  activeGymProfileId: "main",
  updatedAt: new Date(0).toISOString(),
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function sanitizeSettings(input: unknown): AppSettings {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<AppSettings>;
  const num = (v: unknown, d: number, min = -Infinity, max = Infinity) => {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(n, min, max) : d;
  };
  const plates = Array.isArray(raw.plates)
    ? raw.plates.map((p) => Number(p)).filter((p) => Number.isFinite(p) && p > 0)
    : DEFAULT_SETTINGS.plates;
  const gymProfiles = Array.isArray(raw.gymProfiles) && raw.gymProfiles.length
    ? raw.gymProfiles.map((g, i) => ({
        id: String(g.id ?? `gym-${i}`),
        name: String(g.name ?? `Gym ${i + 1}`),
        barWeightKg: num(g.barWeightKg, 20, 5, 50),
        plates: Array.isArray(g.plates) ? g.plates.map((p) => Number(p)).filter((p) => Number.isFinite(p) && p > 0) : DEFAULT_PLATES,
        equipment: Array.isArray(g.equipment) ? g.equipment.map((e) => String(e)) : DEFAULT_GYM_PROFILES[0].equipment,
      }))
    : DEFAULT_SETTINGS.gymProfiles;
  const activeGymProfileId =
    typeof raw.activeGymProfileId === "string" && gymProfiles.some((g) => g.id === raw.activeGymProfileId)
      ? raw.activeGymProfileId
      : gymProfiles[0]?.id ?? "main";

  return {
    theme: raw.theme === "light" || raw.theme === "system" || raw.theme === "dark" ? raw.theme : DEFAULT_SETTINGS.theme,
    accent: ["cyan", "emerald", "amber", "violet", "monochrome"].includes(raw.accent as string) ? (raw.accent as AccentColor) : DEFAULT_SETTINGS.accent,
    density: raw.density === "compact" || raw.density === "comfortable" ? raw.density : DEFAULT_SETTINGS.density,
    wakeLock: raw.wakeLock ?? DEFAULT_SETTINGS.wakeLock,
    keypad: raw.keypad ?? DEFAULT_SETTINGS.keypad,
    weightUnit: raw.weightUnit === "lb" || raw.weightUnit === "kg" ? raw.weightUnit : DEFAULT_SETTINGS.weightUnit,
    measurementUnit: raw.measurementUnit === "in" || raw.measurementUnit === "cm" ? raw.measurementUnit : DEFAULT_SETTINGS.measurementUnit,
    energyUnit: raw.energyUnit === "kJ" || raw.energyUnit === "kcal" ? raw.energyUnit : DEFAULT_SETTINGS.energyUnit,
    barWeightKg: num(raw.barWeightKg, DEFAULT_SETTINGS.barWeightKg, 5, 50),
    plates: plates.length ? plates : DEFAULT_SETTINGS.plates,
    effortScale: raw.effortScale === "rpe" || raw.effortScale === "rir" ? raw.effortScale : DEFAULT_SETTINGS.effortScale,
    autoProgression: raw.autoProgression ?? DEFAULT_SETTINGS.autoProgression,
    warmupProtocol: ["off", "quick2", "standard3", "heavy4"].includes(raw.warmupProtocol as string) ? (raw.warmupProtocol as WarmupProtocol) : DEFAULT_SETTINGS.warmupProtocol,
    autoStartRest: raw.autoStartRest ?? DEFAULT_SETTINGS.autoStartRest,
    restSound: raw.restSound ?? DEFAULT_SETTINGS.restSound,
    restVibration: raw.restVibration ?? DEFAULT_SETTINGS.restVibration,
    adaptiveExpenditure: raw.adaptiveExpenditure ?? DEFAULT_SETTINGS.adaptiveExpenditure,
    goalMode: ["lean-bulk", "maintain", "cut", "recomp"].includes(raw.goalMode as string) ? (raw.goalMode as GoalMode) : DEFAULT_SETTINGS.goalMode,
    weeklyRatePct: num(raw.weeklyRatePct, DEFAULT_SETTINGS.weeklyRatePct, 0, 5),
    macroPreset: ["high-protein", "balanced", "lower-carb", "custom"].includes(raw.macroPreset as string) ? (raw.macroPreset as MacroPreset) : DEFAULT_SETTINGS.macroPreset,
    gymProfiles,
    activeGymProfileId,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : DEFAULT_SETTINGS.updatedAt,
  };
}

export function readSettings(): AppSettings {
  if (typeof window === "undefined") return sanitizeSettings(null);
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    return sanitizeSettings(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitizeSettings(null);
  }
}

export function writeSettings(settings: AppSettings) {
  if (typeof window === "undefined") return;
  const next = sanitizeSettings({ ...settings, updatedAt: new Date().toISOString() });
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
}
