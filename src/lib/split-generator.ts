export interface SplitExercise {
  id?: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  repsMin: number;
  repsMax: number;
  rpeMin: number;
  rpeMax: number;
  restSeconds: number;
  notes?: string;
  swaps?: string[];
  focusPriority?: boolean;
}

export interface SplitDay {
  id?: string;
  name: string;
  focus: string;
  notes?: string;
  exercises: SplitExercise[];
}

export interface CustomSplit {
  id?: string;
  name: string;
  tagline?: string;
  description?: string;
  daysPerWeek: number;
  generatedBy: "ai" | "local";
  days: SplitDay[];
}

export const VALID_MUSCLES = [
  "Chest", "Back", "Quads", "Hamstrings", "Shoulders", "Biceps", "Triceps", "Calves", "Abs",
];

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function sanitizeSplit(raw: unknown, fallback: CustomSplit): CustomSplit {
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const daysRaw = Array.isArray(obj.days) ? obj.days : [];
  const days: SplitDay[] = daysRaw.map((d, i) => sanitizeDay(d, i)).filter((d) => d.exercises.length > 0);
  if (days.length === 0) return fallback;
  return {
    id: typeof obj.id === "string" ? obj.id : `split_${Date.now()}`,
    name: (typeof obj.name === "string" && obj.name.trim() ? obj.name.trim().slice(0, 80) : fallback.name).slice(0, 80),
    tagline: typeof obj.tagline === "string" ? obj.tagline.slice(0, 120) : fallback.tagline,
    description: typeof obj.description === "string" ? obj.description.slice(0, 500) : fallback.description,
    daysPerWeek: clampInt(obj.daysPerWeek, 1, 7, days.length),
    generatedBy: obj.generatedBy === "ai" ? "ai" : "local",
    days,
  };
}

function sanitizeDay(raw: unknown, index: number): SplitDay {
  const d = (raw ?? {}) as Record<string, unknown>;
  const exRaw = Array.isArray(d.exercises) ? d.exercises : [];
  const exercises = exRaw.map((e, i) => sanitizeExercise(e, i)).filter((e) => e.name.length > 0);
  return {
    id: typeof d.id === "string" ? d.id : `day_${index}`,
    name: typeof d.name === "string" && d.name.trim() ? d.name.trim().slice(0, 80) : `Day ${index + 1}`,
    focus: typeof d.focus === "string" ? d.focus.slice(0, 200) : "",
    notes: typeof d.notes === "string" ? d.notes.slice(0, 300) : "",
    exercises,
  };
}

function sanitizeExercise(raw: unknown, index: number): SplitExercise {
  const e = (raw ?? {}) as Record<string, unknown>;
  const muscle = VALID_MUSCLES.find((m) => m.toLowerCase() === String(e.muscleGroup ?? "").toLowerCase()) ?? "Chest";
  const repsMin = clampInt(e.repsMin, 1, 50, 8);
  const repsMax = clampInt(e.repsMax, repsMin, 50, 12);
  const rpeMin = clampInt(e.rpeMin, 6, 10, 8);
  const rpeMax = clampInt(e.rpeMax, rpeMin, 10, 9);
  const swaps = Array.isArray(e.swaps) ? e.swaps.map((s) => String(s).slice(0, 80)).filter(Boolean).slice(0, 4) : [];
  return {
    id: typeof e.id === "string" ? e.id : `ex_${index}`,
    name: typeof e.name === "string" && e.name.trim() ? e.name.trim().slice(0, 80) : `Exercise ${index + 1}`,
    muscleGroup: muscle,
    targetSets: clampInt(e.targetSets, 1, 10, 3),
    repsMin,
    repsMax,
    rpeMin,
    rpeMax,
    restSeconds: clampInt(e.restSeconds, 15, 600, 90),
    notes: typeof e.notes === "string" ? e.notes.slice(0, 300) : "",
    swaps,
    focusPriority: Boolean(e.focusPriority),
  };
}

/** Local smart rule/template fallback. */
export function localGenerateSplit(input: {
  daysPerWeek: number;
  sessionMinutes: number;
  equipment: string;
  focusMuscles: string[];
  goal?: string;
  style?: string;
}): CustomSplit {
  const days = clampInt(input.daysPerWeek, 2, 6, 4);
  const minutes = Number(input.sessionMinutes) || 60;
  const focus = new Set((input.focusMuscles ?? []).map((m) => m.toLowerCase()));
  const maxSets = minutes <= 30 ? 12 : minutes <= 45 ? 16 : minutes <= 60 ? 20 : 24;

  const pool: Record<string, SplitExercise[]> = {
    Chest: [
      { name: "Barbell Bench Press", muscleGroup: "Chest", targetSets: 3, repsMin: 5, repsMax: 8, rpeMin: 8, rpeMax: 9, restSeconds: 150 },
      { name: "Incline Dumbbell Press", muscleGroup: "Chest", targetSets: 3, repsMin: 8, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 120 },
      { name: "Cable Fly", muscleGroup: "Chest", targetSets: 2, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 90 },
    ],
    Back: [
      { name: "Lat Pulldown", muscleGroup: "Back", targetSets: 3, repsMin: 8, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 120 },
      { name: "Chest-supported Row", muscleGroup: "Back", targetSets: 3, repsMin: 8, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 120 },
      { name: "Straight-arm Pulldown", muscleGroup: "Back", targetSets: 2, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 90 },
    ],
    Quads: [
      { name: "Back Squat", muscleGroup: "Quads", targetSets: 3, repsMin: 5, repsMax: 8, rpeMin: 8, rpeMax: 9, restSeconds: 180 },
      { name: "Leg Press", muscleGroup: "Quads", targetSets: 3, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 120 },
      { name: "Leg Extension", muscleGroup: "Quads", targetSets: 2, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 90 },
    ],
    Hamstrings: [
      { name: "Romanian Deadlift", muscleGroup: "Hamstrings", targetSets: 3, repsMin: 8, repsMax: 10, rpeMin: 8, rpeMax: 9, restSeconds: 150 },
      { name: "Seated Leg Curl", muscleGroup: "Hamstrings", targetSets: 3, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 90 },
    ],
    Glutes: [
      { name: "Hip Thrust", muscleGroup: "Glutes", targetSets: 3, repsMin: 8, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 120 },
    ],
    Shoulders: [
      { name: "Overhead Press", muscleGroup: "Shoulders", targetSets: 3, repsMin: 5, repsMax: 8, rpeMin: 8, rpeMax: 9, restSeconds: 150 },
      { name: "Cable Lateral Raise", muscleGroup: "Shoulders", targetSets: 3, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
      { name: "Reverse Pec Deck", muscleGroup: "Shoulders", targetSets: 2, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
    ],
    Biceps: [
      { name: "Incline Dumbbell Curl", muscleGroup: "Biceps", targetSets: 2, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
      { name: "Cable Curl", muscleGroup: "Biceps", targetSets: 2, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
    ],
    Triceps: [
      { name: "Cable Triceps Pressdown", muscleGroup: "Triceps", targetSets: 2, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
      { name: "Overhead Triceps Extension", muscleGroup: "Triceps", targetSets: 2, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 60 },
    ],
    Calves: [{ name: "Standing Calf Raise", muscleGroup: "Calves", targetSets: 3, repsMin: 10, repsMax: 12, rpeMin: 8, rpeMax: 9, restSeconds: 60 }],
    Abs: [{ name: "Cable Crunch", muscleGroup: "Abs", targetSets: 3, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 60 }],
    Forearms: [{ name: "Wrist Curl", muscleGroup: "Forearms", targetSets: 2, repsMin: 12, repsMax: 15, rpeMin: 8, rpeMax: 9, restSeconds: 45 }],
  };

  const kinds =
    days === 2 ? ["full", "full"] :
    days === 3 ? ["full", "full", "full"] :
    days === 4 ? ["upper", "lower", "upper", "lower"] :
    days === 5 ? ["push", "pull", "legs", "upper", "lower"] :
    ["push", "pull", "legs", "push", "pull", "legs"];

  const musclesFor = (kind: string): string[] => {
    switch (kind) {
      case "upper": return ["Chest", "Back", "Shoulders", "Biceps", "Triceps"];
      case "lower": return ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"];
      case "push": return ["Chest", "Shoulders", "Triceps"];
      case "pull": return ["Back", "Biceps", "Shoulders"];
      case "legs": return ["Quads", "Hamstrings", "Glutes", "Calves", "Abs"];
      default: return [...VALID_MUSCLES];
    }
  };

  const daysOut: SplitDay[] = kinds.map((kind, dayIndex) => {
    const muscles = musclesFor(kind);
    // priority first
    const ordered = [...muscles].sort((a, b) => Number(focus.has(b.toLowerCase())) - Number(focus.has(a.toLowerCase())));
    const exercises: SplitExercise[] = [];
    let sets = 0;
    for (const muscle of ordered) {
      if (sets >= maxSets) break;
      const list = pool[muscle] ?? [];
      const ex = list[dayIndex % list.length];
      if (!ex) continue;
      const priority = focus.has(muscle.toLowerCase());
      const targetSets = Math.min(6, ex.targetSets + (priority ? 2 : 0));
      if (sets + targetSets > maxSets && sets > 0) continue;
      sets += targetSets;
      exercises.push({ ...ex, targetSets, focusPriority: priority, swaps: [`${ex.name} (stretch-bias)`, `${ex.name} (joint-friendly)`, `${ex.name} (equipment-free)`].slice(0, 3) });
    }
    return { id: `day_${dayIndex}`, name: `${kind.charAt(0).toUpperCase() + kind.slice(1)} ${dayIndex + 1}`, focus: ordered.join(" · "), notes: `${minutes} min cap`, exercises };
  });

  return { id: `local_${Date.now()}`, name: "Custom Split", tagline: `${days}-day · local`, description: "Locally generated valid split.", daysPerWeek: days, generatedBy: "local", days: daysOut };
}
