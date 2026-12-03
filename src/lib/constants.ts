export const APP_NAME = "Apex";
export const APP_TAGLINE = "Train with intent. Eat with clarity.";

export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Quads",
  "Hamstrings",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Calves",
  "Abs",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const MUSCLE_META: Record<MuscleGroup, { color: string; short: string }> = {
  Chest: { color: "#38BDF8", short: "Chest" },
  Back: { color: "#22D3EE", short: "Back" },
  Quads: { color: "#A78BFA", short: "Quads" },
  Hamstrings: { color: "#60A5FA", short: "Hams" },
  Shoulders: { color: "#34D399", short: "Delts" },
  Biceps: { color: "#FBBF24", short: "Biceps" },
  Triceps: { color: "#FB7185", short: "Triceps" },
  Calves: { color: "#F472B6", short: "Calves" },
  Abs: { color: "#94A3B8", short: "Abs" },
};

export const HYPERTROPHY_LANDMARKS = {
  mev: 8,
  mavLow: 12,
  mavHigh: 18,
  mrv: 20,
};

export const EQUIPMENT_OPTIONS = [
  "Barbell",
  "Dumbbell",
  "Cable",
  "Machine",
  "Bodyweight",
  "Other",
] as const;

export const RPE_OPTIONS = Array.from({ length: 11 }, (_, i) => 5 + i * 0.5);

export type VolumeZone = "under" | "mev" | "mav" | "high" | "mrv";

export function getVolumeZone(sets: number): VolumeZone {
  if (sets < HYPERTROPHY_LANDMARKS.mev) return "under";
  if (sets < HYPERTROPHY_LANDMARKS.mavLow) return "mev";
  if (sets <= HYPERTROPHY_LANDMARKS.mavHigh) return "mav";
  if (sets < HYPERTROPHY_LANDMARKS.mrv) return "high";
  return "mrv";
}

export const ZONE_META: Record<
  VolumeZone,
  { label: string; shortLabel: string; color: string; description: string }
> = {
  under: {
    label: "Below MEV",
    shortLabel: "Low",
    color: "#64748B",
    description: "Below the minimum effective volume — room to add sets.",
  },
  mev: {
    label: "At MEV",
    shortLabel: "MEV",
    color: "#38BDF8",
    description: "Minimum effective volume — enough to grow at a maintenance pace.",
  },
  mav: {
    label: "In MAV",
    shortLabel: "MAV",
    color: "#22D3EE",
    description: "Maximum adaptive volume — the productive hypertrophy sweet spot.",
  },
  high: {
    label: "Above MAV",
    shortLabel: "High",
    color: "#FBBF24",
    description: "Above the usual adaptive range — monitor recovery and joint stress.",
  },
  mrv: {
    label: "At MRV",
    shortLabel: "MRV",
    color: "#FB7185",
    description: "Maximum recoverable volume — only sustainable for short blocks.",
  },
};
