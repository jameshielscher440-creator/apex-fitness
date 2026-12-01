import { queuePush } from "./sync-engine";

export type EquipmentKind = "commercial" | "home" | "bodyweight";
export type SessionMinutes = 30 | 45 | 60 | 75 | 90;

export interface FocusProfile {
  priorityMuscles: string[];
  maintainMuscles: string[];
  trainingDays: number;
  sessionMinutes: SessionMinutes;
  equipment: EquipmentKind;
  focusBonusSets: number;
  expressMode: boolean;
  warmupEnabled: boolean;
  barWeightKg: number;
  plateIncrementsKg: number[];
  updatedAt: string;
}

export const DEFAULT_FOCUS_PROFILE: FocusProfile = {
  priorityMuscles: ["Shoulders", "Back"],
  maintainMuscles: [],
  trainingDays: 4,
  sessionMinutes: 60,
  equipment: "commercial",
  focusBonusSets: 2,
  expressMode: false,
  warmupEnabled: true,
  barWeightKg: 20,
  plateIncrementsKg: [20, 15, 10, 5, 2.5, 1.25],
  updatedAt: new Date().toISOString(),
};

const KEY = "apex.focus.v1";

export function loadFocusProfile(): FocusProfile {
  if (typeof window === "undefined") return DEFAULT_FOCUS_PROFILE;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_FOCUS_PROFILE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FOCUS_PROFILE, ...parsed };
  } catch {
    return DEFAULT_FOCUS_PROFILE;
  }
}

export function saveFocusProfile(profile: FocusProfile) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify({ ...profile, updatedAt: new Date().toISOString() }));
  queuePush("focus");
}

export function resetFocusProfile() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
}
