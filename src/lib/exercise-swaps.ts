export const MOVEMENT_PATTERNS = [
  "Push",
  "Pull",
  "Squat",
  "Hinge",
  "Carry",
  "Isolation",
] as const;

export const STRETCH_BIAS = [
  "long-head stretch",
  "full range",
  "peak contraction",
  "eccentric emphasis",
] as const;

export const JOINT_COMFORT = [
  "knee-friendly",
  "shoulder-friendly",
  "lower-back-friendly",
  "elbow-friendly",
  "hip-friendly",
] as const;

export interface SwapOption {
  name: string;
  movementPattern: (typeof MOVEMENT_PATTERNS)[number];
  jointComfort: (typeof JOINT_COMFORT)[number][];
  stretchBias: (typeof STRETCH_BIAS)[number];
  note?: string;
}

export const SWAP_CATALOG: SwapOption[] = [
  // Push
  { name: "Incline dumbbell press", movementPattern: "Push", jointComfort: ["shoulder-friendly"], stretchBias: "full range" },
  { name: "Machine chest press", movementPattern: "Push", jointComfort: ["shoulder-friendly", "elbow-friendly"], stretchBias: "peak contraction" },
  { name: "Cable fly", movementPattern: "Push", jointComfort: ["shoulder-friendly", "elbow-friendly"], stretchBias: "peak contraction" },
  { name: "Machine shoulder press", movementPattern: "Push", jointComfort: ["shoulder-friendly"], stretchBias: "full range" },
  { name: "Lateral raise (cable)", movementPattern: "Push", jointComfort: ["shoulder-friendly"], stretchBias: "peak contraction" },
  { name: "Overhead triceps extension", movementPattern: "Push", jointComfort: ["elbow-friendly"], stretchBias: "long-head stretch", note: "Lengthens long head of triceps." },
  { name: "Cable triceps pressdown", movementPattern: "Push", jointComfort: ["elbow-friendly"], stretchBias: "peak contraction" },
  { name: "Dip (support machine)", movementPattern: "Push", jointComfort: ["elbow-friendly"], stretchBias: "full range" },
  // Pull
  { name: "Chest-supported row", movementPattern: "Pull", jointComfort: ["lower-back-friendly", "shoulder-friendly"], stretchBias: "full range" },
  { name: "Seated cable row", movementPattern: "Pull", jointComfort: ["lower-back-friendly"], stretchBias: "peak contraction" },
  { name: "Lat pulldown", movementPattern: "Pull", jointComfort: ["lower-back-friendly", "shoulder-friendly"], stretchBias: "long-head stretch" },
  { name: "Pull-up", movementPattern: "Pull", jointComfort: ["lower-back-friendly"], stretchBias: "long-head stretch" },
  { name: "Face pull", movementPattern: "Pull", jointComfort: ["shoulder-friendly"], stretchBias: "peak contraction" },
  { name: "Cable curl", movementPattern: "Pull", jointComfort: ["elbow-friendly"], stretchBias: "peak contraction" },
  { name: "Incline dumbbell curl", movementPattern: "Pull", jointComfort: ["elbow-friendly"], stretchBias: "long-head stretch" },
  // Squat / quad
  { name: "Leg press", movementPattern: "Squat", jointComfort: ["knee-friendly", "lower-back-friendly"], stretchBias: "full range" },
  { name: "Split squat", movementPattern: "Squat", jointComfort: ["knee-friendly", "hip-friendly"], stretchBias: "full range" },
  { name: "Step-up", movementPattern: "Squat", jointComfort: ["knee-friendly", "hip-friendly"], stretchBias: "full range" },
  { name: "Leg extension", movementPattern: "Isolation", jointComfort: ["knee-friendly"], stretchBias: "peak contraction" },
  // Hinge / hamstring
  { name: "Romanian deadlift", movementPattern: "Hinge", jointComfort: ["knee-friendly"], stretchBias: "long-head stretch" },
  { name: "Seated leg curl", movementPattern: "Isolation", jointComfort: ["knee-friendly"], stretchBias: "peak contraction" },
  { name: "Lying leg curl", movementPattern: "Isolation", jointComfort: ["knee-friendly"], stretchBias: "peak contraction" },
  { name: "Hip thrust", movementPattern: "Hinge", jointComfort: ["knee-friendly", "lower-back-friendly"], stretchBias: "peak contraction" },
  { name: "45° back extension", movementPattern: "Hinge", jointComfort: ["knee-friendly"], stretchBias: "full range" },
];

export function swapsFor(exerciseName: string, limit = 4): SwapOption[] {
  const key = exerciseName.toLowerCase();
  return SWAP_CATALOG.filter((s) => s.name.toLowerCase() !== key).slice(0, limit);
}
