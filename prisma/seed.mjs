// @ts-check
import { PrismaClient } from "@prisma/client";
import { extraExercises } from "./extra-exercises.mjs";
import {
  addDays,
  addMinutes,
  isSameDay,
  setHours,
  setMinutes,
  startOfWeek,
  subWeeks,
} from "date-fns";

const prisma = new PrismaClient();

/* ------------------------------------------------------------------ */
/* Deterministic pseudo-randomness so the demo looks the same on reset */
/* ------------------------------------------------------------------ */
let state = 0x9e3779b9;
function rand() {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const roundTo = (value, increment = 2.5) =>
  Math.round(value / increment) * increment;
const e1rm = (weight, reps) => weight * (1 + reps / 30);
const volumeOf = (sets) =>
  sets.reduce((sum, s) => sum + (s.isWarmup ? 0 : s.weight * s.reps), 0);

/* ------------------------------------------------------------------ */
/* Exercise library                                                    */
/* ------------------------------------------------------------------ */
const exercises = [
  {
    key: "bench",
    name: "Barbell Bench Press",
    muscleGroup: "Chest",
    secondaryMuscles: "Front delts, triceps",
    equipment: "Barbell",
    base: 80,
    cues:
      "Plant feet and squeeze the bar. Elbows 45–60° from torso, touch the sternum, press back over the shoulders. Keep shoulder blades pinned.",
  },
  {
    key: "incline_db",
    name: "Incline Dumbbell Press",
    muscleGroup: "Chest",
    secondaryMuscles: "Front delts, triceps",
    equipment: "Dumbbell",
    base: 30,
    cues:
      "Set the bench to 30°. Lower until the elbows are just below torso line, then press up and slightly in. No bouncing out of the hole.",
  },
  {
    key: "machine_press",
    name: "Machine Chest Press",
    muscleGroup: "Chest",
    secondaryMuscles: "Triceps",
    equipment: "Machine",
    base: 65,
    cues:
      "Handles at mid-chest. Drive through the chest, pause briefly at lockout without shrugging. Control the return for a 2-count.",
  },
  {
    key: "cable_fly",
    name: "Cable Fly",
    muscleGroup: "Chest",
    secondaryMuscles: "Front delts",
    equipment: "Cable",
    base: 15,
    cues:
      "Slight forward lean, soft elbows. Bring the hands together in front of the sternum and hold for one second. Stretch wide without letting the shoulders roll forward.",
  },
  {
    key: "dips",
    name: "Weighted Dips",
    muscleGroup: "Chest",
    secondaryMuscles: "Triceps, front delts",
    equipment: "Bodyweight",
    base: 15,
    cues:
      "Torso leaned ~20°. Descend until the upper arms are parallel to the floor, then press. Stop short of shoulder discomfort.",
  },
  {
    key: "pullup",
    name: "Weighted Pull-Up",
    muscleGroup: "Back",
    secondaryMuscles: "Biceps",
    equipment: "Bodyweight",
    base: 10,
    cues:
      "Start from a dead hang with ribs down. Pull the elbows toward the back pockets; chin clears the bar. Full stretch on every rep, no kipping.",
  },
  {
    key: "barbell_row",
    name: "Barbell Row",
    muscleGroup: "Back",
    secondaryMuscles: "Rear delts, biceps",
    equipment: "Barbell",
    base: 70,
    cues:
      "Hinge to ~45°, spine neutral. Pull to the lower ribs, not the chest. Keep the torso angle constant — no heaving.",
  },
  {
    key: "lat_pulldown",
    name: "Lat Pulldown",
    muscleGroup: "Back",
    secondaryMuscles: "Biceps",
    equipment: "Cable",
    base: 65,
    cues:
      "Chest tall, slight lean back. Think elbows-to-hips and pause at the bottom. Let the shoulder blades rise fully at the top.",
  },
  {
    key: "seated_row",
    name: "Seated Cable Row",
    muscleGroup: "Back",
    secondaryMuscles: "Rear delts, biceps",
    equipment: "Cable",
    base: 60,
    cues:
      "Neutral grip, tall chest. Row to the belly button and hold the squeeze. Resist the weight on the way back out.",
  },
  {
    key: "chest_supported_row",
    name: "Chest-Supported Row",
    muscleGroup: "Back",
    secondaryMuscles: "Biceps, rear delts",
    equipment: "Machine",
    base: 55,
    cues:
      "Chest glued to the pad. Pull with the elbows, pause at the top, and avoid shrugging. Slow 3-count eccentric.",
  },
  {
    key: "straight_arm",
    name: "Straight-Arm Pulldown",
    muscleGroup: "Back",
    secondaryMuscles: "Long head triceps",
    equipment: "Cable",
    base: 25,
    cues:
      "Slight hinge, arms nearly straight. Sweep the bar down to thigh level using the lats, not the triceps. Keep the ribcage down.",
  },
  {
    key: "squat",
    name: "Back Squat",
    muscleGroup: "Quads",
    secondaryMuscles: "Glutes, adductors",
    equipment: "Barbell",
    base: 110,
    cues:
      "Brace 360° before unracking. Knees track over the toes, sit straight down, and stand up through the whole foot. Leave 1–2 reps in reserve.",
  },
  {
    key: "hack_squat",
    name: "Hack Squat",
    muscleGroup: "Quads",
    secondaryMuscles: "Glutes",
    equipment: "Machine",
    base: 90,
    cues:
      "Back and hips flat on the sled. Control to a deep position where the pelvis stays neutral. Push through mid-foot, don't let the knees cave.",
  },
  {
    key: "legpress",
    name: "Leg Press",
    muscleGroup: "Quads",
    secondaryMuscles: "Glutes, adductors",
    equipment: "Machine",
    base: 160,
    cues:
      "Feet shoulder-width, toes slightly out. Descend until the thighs are near the torso without the lower back rounding. Press without locking the knees hard.",
  },
  {
    key: "bss",
    name: "Bulgarian Split Squat",
    muscleGroup: "Quads",
    secondaryMuscles: "Glutes, adductors",
    equipment: "Dumbbell",
    base: 30,
    cues:
      "Front foot far enough forward that the knee can travel over the toes. Torso upright for quads. Own the bottom for a count.",
  },
  {
    key: "leg_ext",
    name: "Leg Extension",
    muscleGroup: "Quads",
    secondaryMuscles: "None",
    equipment: "Machine",
    base: 55,
    cues:
      "Align the knee with the cam. Extend fully and squeeze the quad for one second. Lower under control — don't let the stack slam.",
  },
  {
    key: "rdl",
    name: "Romanian Deadlift",
    muscleGroup: "Hamstrings",
    secondaryMuscles: "Glutes, spinal erectors",
    equipment: "Barbell",
    base: 90,
    cues:
      "Soft knees, push the hips back. Keep the bar dragging the legs and the spine neutral. Stop when the hamstring stretch peaks, then drive the hips forward.",
  },
  {
    key: "lying_curl",
    name: "Lying Leg Curl",
    muscleGroup: "Hamstrings",
    secondaryMuscles: "Calves",
    equipment: "Machine",
    base: 35,
    cues:
      "Hips pinned down, toes pulled up. Curl the heels to the glutes and pause. Lower slowly to a full stretch.",
  },
  {
    key: "seated_curl",
    name: "Seated Leg Curl",
    muscleGroup: "Hamstrings",
    secondaryMuscles: "Calves",
    equipment: "Machine",
    base: 40,
    cues:
      "Back against the pad, knees at the pivot. Use the hamstrings to drive the heels down and under. Big stretch at the top.",
  },
  {
    key: "hip_thrust",
    name: "Barbell Hip Thrust",
    muscleGroup: "Hamstrings",
    secondaryMuscles: "Glutes, adductors",
    equipment: "Barbell",
    base: 100,
    cues:
      "Chin tucked, ribs down. Drive the hips to a table-top position and squeeze the glutes hard. Keep the shins vertical at full lockout.",
  },
  {
    key: "ohp",
    name: "Overhead Press",
    muscleGroup: "Shoulders",
    secondaryMuscles: "Triceps, upper chest",
    equipment: "Barbell",
    base: 50,
    cues:
      "Brace hard and squeeze the glutes. Press slightly back, moving the head through as the bar clears the forehead. No excessive lean-back.",
  },
  {
    key: "db_lateral",
    name: "Dumbbell Lateral Raise",
    muscleGroup: "Shoulders",
    secondaryMuscles: "Upper traps",
    equipment: "Dumbbell",
    base: 10,
    cues:
      "Slight forward lean, pinkies slightly high. Sweep the arms out instead of swinging up. Pause at shoulder height and lower for a 3-count.",
  },
  {
    key: "cable_lateral",
    name: "Cable Lateral Raise",
    muscleGroup: "Shoulders",
    secondaryMuscles: "Upper traps",
    equipment: "Cable",
    base: 7.5,
    cues:
      "Cable behind the body for a longer line of pull. Raise to just above shoulder height, then resist all the way down. Torso stays still.",
  },
  {
    key: "rear_delt_fly",
    name: "Rear Delt Fly",
    muscleGroup: "Shoulders",
    secondaryMuscles: "Upper back",
    equipment: "Machine",
    base: 25,
    cues:
      "Chest against the pad, elbows slightly bent. Sweep wide and imagine pulling the shoulder blades apart, not up. Pause at the end range.",
  },
  {
    key: "arnold_press",
    name: "Arnold Press",
    muscleGroup: "Shoulders",
    secondaryMuscles: "Triceps",
    equipment: "Dumbbell",
    base: 18,
    cues:
      "Start with palms facing you at chin height. Rotate the palms out as you press overhead. Keep the ribs stacked over the pelvis.",
  },
  {
    key: "barbell_curl",
    name: "Barbell Curl",
    muscleGroup: "Biceps",
    secondaryMuscles: "Forearms",
    equipment: "Barbell",
    base: 30,
    cues:
      "Elbows tucked, wrists neutral. Curl without swinging the torso. Lower until the elbows are almost straight and keep tension.",
  },
  {
    key: "incline_curl",
    name: "Incline Dumbbell Curl",
    muscleGroup: "Biceps",
    secondaryMuscles: "Forearms",
    equipment: "Dumbbell",
    base: 14,
    cues:
      "Let the arms hang behind the torso for a long head stretch. Curl without letting the elbows drift forward. Control the eccentric.",
  },
  {
    key: "hammer_curl",
    name: "Hammer Curl",
    muscleGroup: "Biceps",
    secondaryMuscles: "Forearms",
    equipment: "Dumbbell",
    base: 16,
    cues:
      "Neutral grip throughout. Keep the elbows at the sides and drive up to a hard squeeze. No torso English.",
  },
  {
    key: "preacher_curl",
    name: "Preacher Curl",
    muscleGroup: "Biceps",
    secondaryMuscles: "Forearms",
    equipment: "Machine",
    base: 25,
    cues:
      "Armpits on the pad, shoulders down. Curl to about 90° and stop short of full elbow flexion. Lower to a controlled stretch.",
  },
  {
    key: "pushdown",
    name: "Cable Triceps Pushdown",
    muscleGroup: "Triceps",
    secondaryMuscles: "None",
    equipment: "Cable",
    base: 30,
    cues:
      "Elbows pinned to the ribs. Extend to full lockout and squeeze. Let the forearms come up while the upper arms stay still.",
  },
  {
    key: "overhead_ext",
    name: "Overhead Cable Extension",
    muscleGroup: "Triceps",
    secondaryMuscles: "Long head triceps",
    equipment: "Cable",
    base: 25,
    cues:
      "Arms overhead, elbows pointing forward. Lower behind the head for a deep long-head stretch, then extend without flaring.",
  },
  {
    key: "skullcrusher",
    name: "EZ-Bar Skull Crusher",
    muscleGroup: "Triceps",
    secondaryMuscles: "None",
    equipment: "Barbell",
    base: 30,
    cues:
      "Upper arms angled slightly back. Lower the bar behind the forehead, then extend. Keep the elbows from flaring wide.",
  },
  {
    key: "close_grip_bench",
    name: "Close-Grip Bench Press",
    muscleGroup: "Triceps",
    secondaryMuscles: "Chest, front delts",
    equipment: "Barbell",
    base: 60,
    cues:
      "Shoulder-width grip. Tuck the elbows and touch the lower chest. Drive up explosively. Leave a rep in reserve for the triceps.",
  },
  {
    key: "standing_calf",
    name: "Standing Calf Raise",
    muscleGroup: "Calves",
    secondaryMuscles: "None",
    equipment: "Machine",
    base: 80,
    cues:
      "Balls of the feet on the platform, knees soft. Full stretch at the bottom, rise to the highest point possible, and pause. No bouncing.",
  },
  {
    key: "seated_calf",
    name: "Seated Calf Raise",
    muscleGroup: "Calves",
    secondaryMuscles: "None",
    equipment: "Machine",
    base: 50,
    cues:
      "Knees bent to bias the soleus. Let the heels sink for a long stretch, then press through the big toe. Pause at the top.",
  },
  {
    key: "hanging_leg_raise",
    name: "Hanging Leg Raise",
    muscleGroup: "Abs",
    secondaryMuscles: "Hip flexors",
    equipment: "Bodyweight",
    base: 0,
    cues:
      "Hang tall and tuck the pelvis before raising. Curl the ribs toward the hips, not just the legs up. Lower without swinging.",
  },
  {
    key: "cable_crunch",
    name: "Cable Crunch",
    muscleGroup: "Abs",
    secondaryMuscles: "None",
    equipment: "Cable",
    base: 35,
    cues:
      "Kneel with the rope by the ears. Crunch the ribs to the pelvis, exhaling fully. Hips stay mostly still — this is spinal flexion, not a hip hinge.",
  },
  {
    key: "ab_wheel",
    name: "Ab Wheel Rollout",
    muscleGroup: "Abs",
    secondaryMuscles: "Lats, shoulders",
    equipment: "Bodyweight",
    base: 0,
    cues:
      "Ribs down and glutes squeezed. Reach as far as you can without the lower back arching. Pull back from the lats and abs.",
  },
  /* ---- Additional exercises (Jeff Nippard-style, evidence-based) ---- */
  { key: "pec_deck", name: "Pec Deck Fly", muscleGroup: "Chest", secondaryMuscles: "Front delts", equipment: "Machine", base: 35, cues: "Hold a slight bend in the elbows. Bring the pads together and pause; control the stretch. No shoulder shrugging.", tempo: "2s eccentric, 1s squeeze", movementPattern: "Push", stretchBias: "Peak contraction + stretch", jointComfort: "shoulder-friendly; reduce range if discomfort", commonMistakes: "Opening arms too wide; shrugging shoulders." },
  { key: "decline_bench", name: "Decline Bench Press", muscleGroup: "Chest", secondaryMuscles: "Front delts, triceps", equipment: "Barbell", base: 70, cues: "Slight decline. Lower to the lower chest, press back and slightly down. Keep shoulder blades retracted.", tempo: "2s eccentric, explosive concentric", movementPattern: "Push", stretchBias: "Long lower-chest stretch", jointComfort: "shoulder-friendly when range is controlled", commonMistakes: "Flaring elbows; letting the bar drift up." },
  { key: "incline_bb_press", name: "Incline Barbell Press", muscleGroup: "Chest", secondaryMuscles: "Front delts, triceps", equipment: "Barbell", base: 55, cues: "Bench at 30°. Lower to the upper chest, press back and slightly down. Do not shrug.", tempo: "2s eccentric, explosive concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; avoid excessive incline", commonMistakes: "Too steep; incomplete lowering." },
  { key: "chest_supported_db_press", name: "Chest-supported Dumbbell Press", muscleGroup: "Chest", secondaryMuscles: "Front delts, triceps", equipment: "Dumbbell", base: 28, cues: "Lie on an incline bench. Controlled lowering, press without arching or losing scapular retraction.", tempo: "2s eccentric, 1s pause, smooth concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; stabilises lower back", commonMistakes: "Using momentum; arching the back." },
  { key: "single_arm_cable_fly", name: "Single-arm Cable Fly", muscleGroup: "Chest", secondaryMuscles: "Front delts", equipment: "Cable", base: 12, cues: "Step away slightly. Horizontal adduction, soft elbow. Squeeze across the body; controlled return.", tempo: "1s concentric, 2s eccentric", movementPattern: "Push", stretchBias: "Peak contraction", jointComfort: "shoulder-friendly; reduce stretch if discomfort", commonMistakes: "Turning it into a press; shrugging." },
  { key: "deficit_pushup", name: "Deficit Push-Up", muscleGroup: "Chest", secondaryMuscles: "Front delts, triceps", equipment: "Bodyweight", base: 0, cues: "Hands on plates/dumbbells. Greater chest stretch; chest to hands; core locked. No sagging.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Push", stretchBias: "Deep stretch", jointComfort: "shoulder-friendly; stop if shoulder pain", commonMistakes: "Sagging hips; partial range." },
  { key: "tbar_row", name: "Chest-supported T-bar Row", muscleGroup: "Back", secondaryMuscles: "Rear delts, biceps", equipment: "Machine", base: 55, cues: "Chest on pad. Pull elbows back; squeeze scapulae; no lower-back rounding.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Full range", jointComfort: "lower-back-friendly", commonMistakes: "Using lower back; shrugging." },
  { key: "single_arm_cable_row", name: "Single-arm Cable Row", muscleGroup: "Back", secondaryMuscles: "Rear delts, biceps", equipment: "Cable", base: 30, cues: "Torso stable, slight hinge. Pull elbow past torso; squeeze. Controlled return to full stretch.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Peak contraction", jointComfort: "lower-back-friendly", commonMistakes: "Rotating torso; pulling with arm only." },
  { key: "wide_grip_row", name: "Wide-grip Seated Row", muscleGroup: "Back", secondaryMuscles: "Rear delts, biceps", equipment: "Cable", base: 55, cues: "Wider grip emphasises upper back. Pull to torso; chest up; no shrug.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Upper-back emphasis", jointComfort: "shoulder-friendly when range is comfortable", commonMistakes: "Shrugging; leaning back excessively." },
  { key: "chinup", name: "Chin-Up", muscleGroup: "Back", secondaryMuscles: "Biceps", equipment: "Bodyweight", base: 0, cues: "Underhand grip. Full hang; pull chin over bar; no kipping. Add weight when reps are easy.", tempo: "1s concentric, controlled eccentric", movementPattern: "Pull", stretchBias: "Full hang + peak contraction", jointComfort: "elbow-friendly when progressed gradually", commonMistakes: "Kipping; partial range." },
  { key: "bb_pullover", name: "Barbell Pullover", muscleGroup: "Back", secondaryMuscles: "Chest, serratus", equipment: "Barbell", base: 30, cues: "Slight elbow bend. Lower overhead until lats stretch; return without arching. Core ribs down.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Pull", stretchBias: "Long-lat stretch", jointComfort: "shoulder-friendly; reduce range if discomfort", commonMistakes: "Arching lower back; moving elbows." },
  { key: "face_pull", name: "Face Pull", muscleGroup: "Back", secondaryMuscles: "Rear delts, upper traps", equipment: "Cable", base: 25, cues: "Rope at eye level. Pull to forehead; externally rotate; squeeze rear delts.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Peak contraction", jointComfort: "shoulder-friendly", commonMistakes: "Pulling too heavy; shrugging." },
  { key: "reverse_pec_deck", name: "Reverse Pec Deck", muscleGroup: "Shoulders", secondaryMuscles: "Upper back", equipment: "Machine", base: 20, cues: "Slight forward lean. Pull handles back and slightly down; squeeze rear delts; no shrug.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Peak contraction", jointComfort: "shoulder-friendly", commonMistakes: "Using lower back; going too heavy." },
  { key: "seated_bb_press", name: "Seated Barbell Press", muscleGroup: "Shoulders", secondaryMuscles: "Triceps, upper chest", equipment: "Barbell", base: 45, cues: "Ribs down, glutes tight. Press straight up; no excessive back arch. Lower under control.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; avoid excessive arching", commonMistakes: "Arching; shrugging." },
  { key: "machine_shoulder_press", name: "Machine Shoulder Press", muscleGroup: "Shoulders", secondaryMuscles: "Triceps", equipment: "Machine", base: 35, cues: "Seat set so handles are at shoulder height. Press up; controlled return; no shrug.", tempo: "2s eccentric, 1s pause, smooth concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; stable", commonMistakes: "Incomplete range; shrugging." },
  { key: "landmine_press", name: "Landmine Press", muscleGroup: "Shoulders", secondaryMuscles: "Triceps, upper chest", equipment: "Barbell", base: 25, cues: "Press in an arc overhead; ribs down. Unilateral option available. Controlled return.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; good for tight shoulders", commonMistakes: "Shrugging; leaning excessively." },
  { key: "cable_curl", name: "Cable Curl", muscleGroup: "Biceps", secondaryMuscles: "Forearms", equipment: "Cable", base: 18, cues: "Constant tension. Elbows tucked; supinate slightly at top; controlled eccentric.", tempo: "1s concentric, 2s eccentric", movementPattern: "Pull", stretchBias: "Constant tension", jointComfort: "elbow-friendly", commonMistakes: "Swinging; partial range." },
  { key: "cable_overhead_ext", name: "Cable Overhead Triceps Extension", muscleGroup: "Triceps", secondaryMuscles: "Long head triceps", equipment: "Cable", base: 15, cues: "Face away from cable. Extend; elbows forward; squeeze triceps; controlled return.", tempo: "1s concentric, 2s eccentric", movementPattern: "Push", stretchBias: "Long-head stretch", jointComfort: "elbow-friendly", commonMistakes: "Flaring elbows; shrugging." },
  { key: "bench_dip", name: "Bench Dip", muscleGroup: "Triceps", secondaryMuscles: "Chest, front delts", equipment: "Bodyweight", base: 0, cues: "Support on a bench. Lower until ~90°; press; keep hips close. Reduce range if shoulder discomfort.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Push", stretchBias: "Full range", jointComfort: "shoulder-friendly; stop if discomfort", commonMistakes: "Shoulder shrug; going too deep." },
  { key: "front_squat", name: "Front Squat", muscleGroup: "Quads", secondaryMuscles: "Glutes, core", equipment: "Barbell", base: 55, cues: "Elbows high. Upright torso. Sit between hips; knees track toes; press up.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Squat", stretchBias: "Full range", jointComfort: "knee-friendly; requires thoracic mobility", commonMistakes: "Dropping elbows; leaning forward." },
  { key: "goblet_squat", name: "Goblet Squat", muscleGroup: "Quads", secondaryMuscles: "Glutes, core", equipment: "Dumbbell", base: 25, cues: "Hold weight at chest. Upright torso; full range; knees track toes.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Squat", stretchBias: "Full range", jointComfort: "knee-friendly; beginner-friendly", commonMistakes: "Heels lifting; partial range." },
  { key: "reverse_lunge", name: "Reverse Lunge", muscleGroup: "Quads", secondaryMuscles: "Glutes, hamstrings", equipment: "Dumbbell", base: 16, cues: "Step back; front knee tracks toe; upright. Controlled return. Unilateral.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Squat", stretchBias: "Full range", jointComfort: "knee-friendly; hip-friendly", commonMistakes: "Front knee caving; pushing off back foot." },
  { key: "nordic_curl", name: "Nordic Hamstring Curl", muscleGroup: "Hamstrings", secondaryMuscles: "Glutes, calves", equipment: "Bodyweight", base: 0, cues: "Ankles secured. Lower slowly; use hands as needed; pull back up. Eccentric emphasis.", tempo: "slow eccentric, assisted concentric", movementPattern: "Isolation", stretchBias: "Eccentric lengthening", jointComfort: "knee-friendly; progress slowly", commonMistakes: "Dropping; not controlling eccentric." },
  { key: "ghr", name: "Glute-ham Raise", muscleGroup: "Hamstrings", secondaryMuscles: "Glutes, calves", equipment: "Machine", base: 0, cues: "Hinge at hips; lower torso; pull back by squeezing hamstrings. Core locked.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Hinge", stretchBias: "Eccentric + peak contraction", jointComfort: "knee-friendly; progress slowly", commonMistakes: "Not hinging; using lower back." },
  { key: "single_leg_rdl", name: "Single-leg Romanian Deadlift", muscleGroup: "Hamstrings", secondaryMuscles: "Glutes, core", equipment: "Dumbbell", base: 14, cues: "Single leg. Hinge; hips back; knee soft; return. Keep pelvis level.", tempo: "controlled eccentric, smooth concentric", movementPattern: "Hinge", stretchBias: "Hamstring stretch", jointComfort: "knee-friendly; balance; lower-back-friendly", commonMistakes: "Rotating pelvis; knee collapse." },
  { key: "single_leg_calf", name: "Single-leg Calf Raise", muscleGroup: "Calves", secondaryMuscles: "Ankle stabilisers", equipment: "Bodyweight", base: 0, cues: "Full stretch bottom; rise to tiptoe; controlled. Add weight.", tempo: "1s squeeze, 2s eccentric", movementPattern: "Isolation", stretchBias: "Stretch + peak contraction", jointComfort: "ankle-friendly", commonMistakes: "Partial range; bouncing." },
  { key: "hanging_knee_raise", name: "Hanging Knee Raise", muscleGroup: "Abs", secondaryMuscles: "Hip flexors", equipment: "Bodyweight", base: 0, cues: "Ribs down. Raise knees; avoid swinging; lower with control.", tempo: "controlled eccentric", movementPattern: "Isolation", stretchBias: "Peak contraction", jointComfort: "lower-back-friendly; tuck pelvis", commonMistakes: "Swinging; arching lower back." },
  { key: "reverse_crunch", name: "Reverse Crunch", muscleGroup: "Abs", secondaryMuscles: "Lower abs", equipment: "Bodyweight", base: 0, cues: "Curl pelvis toward ribs; no hip thrust. Controlled.", tempo: "1s concentric, controlled eccentric", movementPattern: "Isolation", stretchBias: "Peak contraction", jointComfort: "lower-back-friendly", commonMistakes: "Using hip flexors; swinging." },
  { key: "plank", name: "Plank", muscleGroup: "Abs", secondaryMuscles: "Shoulders, back", equipment: "Bodyweight", base: 0, cues: "Ribs down; glutes tight; straight line; breathe. Hold.", tempo: "isometric", movementPattern: "Isolation", stretchBias: "Anti-extension", jointComfort: "lower-back-friendly; progress duration", commonMistakes: "Sagging hips; shrugging." },
  { key: "side_plank", name: "Side Plank", muscleGroup: "Abs", secondaryMuscles: "Obliques, shoulders", equipment: "Bodyweight", base: 0, cues: "Stack hips; straight line; don't rotate. Hold.", tempo: "isometric", movementPattern: "Isolation", stretchBias: "Anti-lateral flexion", jointComfort: "shoulder-friendly; progress duration", commonMistakes: "Hips sagging; rotating." },
  { key: "pallof_press", name: "Pallof Press", muscleGroup: "Abs", secondaryMuscles: "Obliques", equipment: "Cable", base: 12, cues: "Stand side-on. Press straight out; resist rotation. Controlled return.", tempo: "1s press, 2s return", movementPattern: "Isolation", stretchBias: "Anti-rotation", jointComfort: "lower-back-friendly", commonMistakes: "Rotating; shrugging." },
];

// Way more exercises (non-destructive seed too)
exercises.push(...extraExercises);

/* ------------------------------------------------------------------ */
/* Program templates                                                   */
/* ------------------------------------------------------------------ */
const ex = (key, targetSets, reps, rpe, rest, notes) => ({
  key,
  targetSets,
  repsMin: reps[0],
  repsMax: reps[1],
  rpeMin: rpe[0],
  rpeMax: rpe[1],
  restSeconds: rest,
  notes,
});

const upperLower = {
  name: "Upper / Lower Hypertrophy",
  tagline: "4-day · Hypertrophy",
  description:
    "Two upper and two lower sessions pairing heavy compound work with targeted hypertrophy volume. Each muscle is trained twice weekly with RPE-based autoregulation.",
  daysPerWeek: 4,
  sortOrder: 1,
  workouts: [
    {
      name: "Upper A",
      focus: "Chest · Back · Shoulders · Arms",
      notes: "Push/pull heavy day. Add load when all working sets reach the top of the rep range at RPE ≤ 9.",
      exercises: [
        ex("bench", 4, [6, 8], [8, 9], 180, "Lead with a heavy top set, then match it. Add 2.5 kg once all sets hit 8 reps."),
        ex("pullup", 4, [6, 8], [8, 9], 180, "Weighted. Full dead-hang stretch; never sacrifice range for load."),
        ex("incline_db", 3, [8, 10], [8, 9], 120, "30° incline. Keep elbows tucked to bias the upper chest."),
        ex("chest_supported_row", 3, [8, 10], [8, 9], 120, "Pause at the chest. The pad removes lower-back fatigue so you can push volume."),
        ex("cable_lateral", 3, [12, 15], [8, 9], 60, "Slow eccentric. Stop just above shoulder height."),
        ex("incline_curl", 3, [10, 12], [8, 9], 60, "Let the biceps stretch fully on the bench."),
        ex("overhead_ext", 3, [10, 12], [8, 9], 60, "Deep stretch overhead; stop 1 rep shy of failure."),
      ],
    },
    {
      name: "Lower A",
      focus: "Quads · Hamstrings · Calves · Abs",
      notes: "Squat-led lower day. Keep the first two sets at RPE 8 and autoregulate the remainder.",
      exercises: [
        ex("squat", 4, [6, 8], [8, 9], 240, "Take 3 minutes before the first working set. Add 2.5 kg when all 4 sets hit 8 reps."),
        ex("rdl", 3, [8, 10], [8, 9], 180, "Hinge until the hamstring stretch peaks. No lower-back rounding."),
        ex("legpress", 3, [10, 12], [8, 9], 120, "Feet mid-platform, controlled depth. Push volume here, not on the squat."),
        ex("leg_ext", 3, [12, 15], [8, 9], 60, "One-second squeeze at lockout; 3-second negative."),
        ex("standing_calf", 4, [10, 12], [8, 9], 60, "Full stretch and pause. Calves respond to range, not ego load."),
        ex("hanging_leg_raise", 3, [10, 15], [8, 9], 60, "Tuck the pelvis first. Add reps before adding load."),
      ],
    },
    {
      name: "Upper B",
      focus: "Shoulders · Back · Chest · Arms",
      notes: "Overhead-led upper day. Keep the OHP strict and let the accessories drive weekly volume.",
      exercises: [
        ex("ohp", 4, [5, 7], [8, 9], 180, "Squeeze the glutes and press slightly back. Add 2.5 kg when all sets hit 7 reps."),
        ex("lat_pulldown", 4, [8, 10], [8, 9], 120, "Chest tall. Drive elbows to hips, pause at the bottom."),
        ex("machine_press", 3, [8, 10], [8, 9], 120, "Pause just off the chest. Add a big squeeze at lockout."),
        ex("seated_row", 3, [10, 12], [8, 9], 90, "Pull to the navel. Keep the torso upright — no rocking."),
        ex("cable_lateral", 4, [12, 15], [8, 9], 60, "High-frequency lateral raise volume. Chase the burn, not the weight."),
        ex("hammer_curl", 3, [10, 12], [8, 9], 60, "Neutral grip. Elbows stay at the sides."),
        ex("skullcrusher", 3, [10, 12], [8, 9], 60, "Upper arms slightly behind the torso for a longer triceps stretch."),
      ],
    },
    {
      name: "Lower B",
      focus: "Glutes · Hamstrings · Quads · Calves",
      notes: "Posterior-chain biased lower day. Ideal place to accumulate volume with less axial fatigue.",
      exercises: [
        ex("hack_squat", 4, [8, 10], [8, 9], 180, "Controlled depth, knees tracking toes. Add 5 kg each week you hit 10s."),
        ex("hip_thrust", 3, [8, 10], [8, 9], 120, "Pause at lockout for one second. Ribs stay down."),
        ex("seated_curl", 3, [10, 12], [8, 9], 90, "Long stretch under load. No hip lifting."),
        ex("leg_ext", 3, [12, 15], [8, 9], 60, "Full extension, hard squeeze. Keep the tempo strict."),
        ex("seated_calf", 4, [12, 15], [8, 9], 60, "Soleus focus. Slow, full-range reps."),
        ex("cable_crunch", 3, [12, 15], [8, 9], 60, "Exhale hard at the bottom. Keep the hips fixed."),
      ],
    },
  ],
};

const ppl = {
  name: "Push Pull Legs",
  tagline: "6-day · High frequency",
  description:
    "A six-day push/pull/legs rotation with two distinct sessions per pattern. Built for lifters who recover well and want high weekly volume with manageable per-session fatigue.",
  daysPerWeek: 6,
  sortOrder: 2,
  workouts: [
    {
      name: "Push A",
      focus: "Chest · Shoulders · Triceps",
      notes: "Heavy bench leads. Keep RPE honest — this is the highest-output push session of the week.",
      exercises: [
        ex("bench", 4, [6, 8], [8, 9], 180, "Top set then back-offs. Add 2.5 kg when all sets hit 8 at RPE 9."),
        ex("ohp", 3, [6, 8], [8, 9], 150, "Strict press. No leg drive, minimal lean-back."),
        ex("incline_db", 3, [8, 10], [8, 9], 120, "Elbows ~45°. Controlled eccentric."),
        ex("cable_lateral", 3, [12, 15], [8, 9], 60, "Cable behind the body. Sweep out, not up."),
        ex("pushdown", 3, [10, 12], [8, 9], 60, "Elbows pinned. Full extension, one-second squeeze."),
        ex("overhead_ext", 3, [10, 12], [8, 9], 60, "Long-head focus. Deep stretch every rep."),
      ],
    },
    {
      name: "Pull A",
      focus: "Back · Biceps",
      notes: "Vertical pull priority. If grip fails first, use straps on the top sets.",
      exercises: [
        ex("pullup", 4, [6, 8], [8, 9], 180, "Weighted. Chest up, chin over the bar, full stretch."),
        ex("barbell_row", 4, [6, 8], [8, 9], 180, "45° torso. Pull to the lower ribs; no bouncing."),
        ex("lat_pulldown", 3, [10, 12], [8, 9], 90, "Slight lean back, pause at the bottom."),
        ex("rear_delt_fly", 3, [12, 15], [8, 9], 60, "Lead with the elbows, not the hands."),
        ex("incline_curl", 3, [10, 12], [8, 9], 60, "Let the arms hang behind the torso."),
        ex("hammer_curl", 3, [10, 12], [8, 9], 60, "Neutral grip. No swinging."),
      ],
    },
    {
      name: "Legs A",
      focus: "Quads · Hamstrings · Calves",
      notes: "Squat priority. Keep the RDL strict — it is a hinge, not a deadlift.",
      exercises: [
        ex("squat", 4, [6, 8], [8, 9], 240, "Brace 360°. Leave 1–2 reps in reserve on the first three sets."),
        ex("rdl", 3, [8, 10], [8, 9], 180, "Hips back, bar close, spine neutral."),
        ex("legpress", 3, [10, 12], [8, 9], 120, "Controlled depth. Don't let the lower back round."),
        ex("lying_curl", 3, [10, 12], [8, 9], 90, "Hips down, toes up. Pause in the shortened position."),
        ex("standing_calf", 4, [10, 12], [8, 9], 60, "Full stretch, hard pause at the top."),
        ex("hanging_leg_raise", 3, [10, 15], [8, 9], 60, "Posterior pelvic tilt before every rep."),
      ],
    },
    {
      name: "Push B",
      focus: "Upper chest · Shoulders · Triceps",
      notes: "Incline-led day. Keep loads 5–10% below Push A and chase quality reps.",
      exercises: [
        ex("incline_db", 4, [6, 8], [8, 9], 180, "Heavy incline press. Start with a spotter if needed."),
        ex("machine_press", 3, [8, 10], [8, 9], 120, "Pause at the chest. Full lockout without shrugging."),
        ex("cable_fly", 3, [12, 15], [8, 9], 60, "Long stretch, one-second squeeze."),
        ex("cable_lateral", 4, [12, 15], [8, 9], 60, "Strict. Shoulders do the work, traps relax."),
        ex("skullcrusher", 3, [10, 12], [8, 9], 60, "Elbows tucked. Lower behind the forehead."),
        ex("dips", 3, [8, 12], [8, 9], 90, "Lean forward slightly. Add weight once 12 reps feel easy."),
      ],
    },
    {
      name: "Pull B",
      focus: "Back thickness · Biceps",
      notes: "Row-led day. Retract the shoulder blade before every pull.",
      exercises: [
        ex("barbell_row", 4, [6, 8], [8, 9], 180, "Pull to the lower ribs. Keep the torso angle constant."),
        ex("chest_supported_row", 3, [8, 10], [8, 9], 120, "Pause at the top for one second."),
        ex("straight_arm", 3, [12, 15], [8, 9], 60, "Lats do the work; keep the elbows soft."),
        ex("seated_row", 3, [10, 12], [8, 9], 90, "Neutral grip. Tall chest and controlled return."),
        ex("preacher_curl", 3, [10, 12], [8, 9], 60, "Stop short of full elbow flexion at the top."),
        ex("hammer_curl", 3, [10, 12], [8, 9], 60, "Brachiialis focus. Keep the wrists neutral."),
      ],
    },
    {
      name: "Legs B",
      focus: "Quads · Glutes · Hamstrings · Abs",
      notes: "Machine-led leg day. Push close to failure on isolations; keep compounds at RPE 8–9.",
      exercises: [
        ex("hack_squat", 4, [8, 10], [8, 9], 180, "Deep, controlled reps. Knees track toes."),
        ex("hip_thrust", 3, [8, 10], [8, 9], 120, "Glute squeeze at the top. Ribs down."),
        ex("leg_ext", 3, [12, 15], [8, 9], 60, "One-second lockout squeeze."),
        ex("seated_curl", 3, [10, 12], [8, 9], 90, "Full stretch. Don't let the hips lift."),
        ex("seated_calf", 4, [12, 15], [8, 9], 60, "Soleus focus. Slow eccentric."),
        ex("ab_wheel", 3, [10, 12], [8, 9], 60, "Brace hard. Only roll as far as you can keep the ribs down."),
      ],
    },
  ],
};

const fullBody = {
  name: "Full-Body 3x",
  tagline: "3-day · Full body",
  description:
    "Three full-body sessions per week. Each muscle trained 3x weekly with balanced push/pull, squat/hinge, and progression. Great for shorter weeks and beginners.",
  daysPerWeek: 3,
  sortOrder: 4,
  workouts: [
    {
      name: "Full Body A",
      focus: "Squat · Push · Pull",
      notes: "Squat-led. Keep RPE 8–9; progress when all sets hit top of range.",
      exercises: [
        ex("squat", 3, [5, 8], [8, 9], 180, "Brace; progress load weekly."),
        ex("bench", 3, [5, 8], [8, 9], 150, "Heavy first set; match; add when 8s hit."),
        ex("seated_row", 3, [8, 12], [8, 9], 90, "Pull to navel; no rocking."),
        ex("ohp", 2, [6, 10], [8, 9], 120, "Strict; ribs down."),
        ex("hanging_leg_raise", 3, [10, 15], [8, 9], 60, "Tuck pelvis."),
      ],
    },
    {
      name: "Full Body B",
      focus: "Hinge · Push · Pull",
      notes: "Hinge-led. Keep RDL strict; press + pull balance.",
      exercises: [
        ex("rdl", 3, [6, 10], [8, 9], 150, "Hinge; hamstring stretch; neutral spine."),
        ex("incline_db", 3, [8, 12], [8, 9], 120, "30°; controlled."),
        ex("lat_pulldown", 3, [8, 12], [8, 9], 90, "Pause bottom; full stretch."),
        ex("hack_squat", 3, [8, 12], [8, 9], 150, "Controlled depth; knees track."),
        ex("standing_calf", 3, [10, 15], [8, 9], 60, "Full range; hard pause."),
      ],
    },
    {
      name: "Full Body C",
      focus: "Unilateral · Push · Pull",
      notes: "Unilateral + machine focus; progress reps before load.",
      exercises: [
        ex("bss", 3, [8, 10], [8, 9], 120, "Split squat; front knee tracks; upright."),
        ex("machine_press", 3, [8, 12], [8, 9], 120, "Pause; full lockout."),
        ex("chest_supported_row", 3, [8, 12], [8, 9], 90, "Pad removes lower back."),
        ex("leg_ext", 3, [12, 15], [8, 9], 60, "Squeeze; controlled eccentric."),
        ex("cable_crunch", 3, [12, 15], [8, 9], 60, "Spinal flexion; hips fixed."),
      ],
    },
  ],
};

const powerbuilding = {
  name: "Powerbuilding 4x",
  tagline: "4-day · Strength + hypertrophy",
  description:
    "Heavy compounds at low reps + hypertrophy accessories at moderate reps. 4-day upper/lower. Jeff Nippard-style double progression + RPE.",
  daysPerWeek: 4,
  sortOrder: 5,
  workouts: [
    {
      name: "Lower Strength",
      focus: "Squat · Hinge · Quads",
      notes: "Heavy compounds; RPE 8–9; top of range → +2.5 kg.",
      exercises: [
        ex("squat", 4, [3, 5], [8, 9], 240, "Strength; long rest; progress."),
        ex("rdl", 3, [5, 8], [8, 9], 180, "Strict; progress."),
        ex("legpress", 3, [8, 12], [8, 9], 120, "Volume; not instead of squat."),
        ex("seated_curl", 3, [10, 12], [8, 9], 90, "Stretch; squeeze."),
        ex("standing_calf", 4, [8, 12], [8, 9], 60, "Range; pause."),
      ],
    },
    {
      name: "Upper Strength",
      focus: "Bench · Row · Press",
      notes: "Heavy compounds; strict form; progress.",
      exercises: [
        ex("bench", 4, [3, 5], [8, 9], 240, "Progress +2.5 kg."),
        ex("barbell_row", 4, [5, 8], [8, 9], 180, "Neutral; no bounce."),
        ex("ohp", 3, [4, 6], [8, 9], 180, "Strict; progress."),
        ex("close_grip_bench", 3, [6, 8], [8, 9], 120, "Triceps; elbows."),
        ex("cable_fly", 3, [12, 15], [8, 9], 60, "Squeeze."),
      ],
    },
    {
      name: "Lower Hypertrophy",
      focus: "Volume · Quads · Hamstrings",
      notes: "Moderate reps; push close to failure on isolations.",
      exercises: [
        ex("hack_squat", 3, [8, 10], [8, 9], 150, "Depth; knees."),
        ex("bss", 3, [8, 10], [8, 9], 120, "Unilateral; balance."),
        ex("hip_thrust", 3, [8, 12], [8, 9], 120, "Glutes; ribs down."),
        ex("lying_curl", 3, [10, 12], [8, 9], 90, "Hamstrings; hips down."),
        ex("leg_ext", 3, [12, 15], [8, 9], 60, "Squeeze; slow."),
      ],
    },
    {
      name: "Upper Hypertrophy",
      focus: "Volume · Chest · Back · Arms",
      notes: "Moderate reps; targeted volume.",
      exercises: [
        ex("incline_db", 3, [8, 12], [8, 9], 120, "Upper chest; controlled."),
        ex("chest_supported_row", 3, [8, 12], [8, 9], 90, "Back; pad."),
        ex("cable_lateral", 4, [12, 15], [8, 9], 60, "Delts; strict."),
        ex("incline_curl", 3, [10, 12], [8, 9], 60, "Stretch."),
        ex("overhead_ext", 3, [10, 12], [8, 9], 60, "Long head; stretch."),
      ],
    },
  ],
};

/* ------------------------------------------------------------------ */
/* Seeding                                                            */
/* ------------------------------------------------------------------ */
async function main() {
  console.log("Clearing existing data…");
  await prisma.setLog.deleteMany();
  await prisma.session.deleteMany();
  await prisma.workoutExercise.deleteMany();
  await prisma.workout.deleteMany();
  await prisma.program.deleteMany();
  await prisma.exercise.deleteMany();

  console.log(`Creating ${exercises.length} exercises…`);
  const exerciseIds = new Map();
  const exerciseByKey = new Map();
  for (const item of exercises) {
    const created = await prisma.exercise.create({
      data: {
        name: item.name,
        muscleGroup: item.muscleGroup,
        secondaryMuscles: item.secondaryMuscles,
        equipment: item.equipment,
        cues: item.cues,
        videoUrl: item.videoUrl ?? null,
        tempo: item.tempo ?? null,
        movementPattern: item.movementPattern ?? null,
        stretchBias: item.stretchBias ?? null,
        jointComfort: item.jointComfort ?? null,
        commonMistakes: item.commonMistakes ?? null,
      },
    });
    exerciseIds.set(item.key, created.id);
    exerciseByKey.set(item.key, { ...item, id: created.id });
  }

  async function createProgram(data) {
    const workouts = [];
    for (let i = 0; i < data.workouts.length; i++) {
      const workout = data.workouts[i];
      workouts.push({
        name: workout.name,
        focus: workout.focus,
        dayIndex: i,
        notes: workout.notes,
        exercises: {
          create: workout.exercises.map((entry, order) => ({
            exerciseId: exerciseIds.get(entry.key),
            order,
            targetSets: entry.targetSets,
            repsMin: entry.repsMin,
            repsMax: entry.repsMax,
            rpeMin: entry.rpeMin,
            rpeMax: entry.rpeMax,
            restSeconds: entry.restSeconds,
            notes: entry.notes,
          })),
        },
      });
    }
    return prisma.program.create({
      data: {
        name: data.name,
        tagline: data.tagline,
        description: data.description,
        daysPerWeek: data.daysPerWeek,
        isActive: data.isActive ?? false,
        isCustom: data.isCustom ?? false,
        sortOrder: data.sortOrder ?? 0,
        workouts: { create: workouts },
      },
      include: {
        workouts: {
          orderBy: { dayIndex: "asc" },
          include: {
            exercises: {
              orderBy: { order: "asc" },
              include: { exercise: true },
            },
          },
        },
      },
    });
  }

  console.log("Creating programs…");
  const ul = await createProgram({ ...upperLower, isActive: true });
  const pplProgram = await createProgram({ ...ppl, isActive: false });
  await createProgram({ ...fullBody, isActive: false });
  await createProgram({ ...powerbuilding, isActive: false });
  const custom = await createProgram({
    name: "Custom Workouts",
    tagline: "Your own sessions",
    description:
      "Build a session from the exercise library, set your targets, and start training. Custom workouts keep their own progression history.",
    daysPerWeek: 0,
    isCustom: true,
    sortOrder: 3,
    workouts: [],
  });

  // Inject workout ids onto working copies for history generation.
  function attach(program, template) {
    return program.workouts.map((w, i) => ({
      ...w,
      template: template.workouts[i],
    }));
  }
  const ulWorkouts = attach(ul, upperLower);
  const pplWorkouts = attach(pplProgram, ppl);
  const allWorkouts = [...ulWorkouts, ...pplWorkouts];

  /* Six weeks of history: two PPL weeks followed by four Upper/Lower weeks. */
  const now = new Date();
  const thisMonday = startOfWeek(now, { weekStartsOn: 1 });
  const schedule = [];

  // PPL weeks: Monday → Saturday, six weeks and five weeks ago.
  for (const weeksAgo of [6, 5]) {
    const weekStart = subWeeks(thisMonday, weeksAgo);
    pplWorkouts.forEach((workout, dayIndex) => {
      schedule.push({
        date: addDays(weekStart, dayIndex),
        workout,
        weeksAgo,
        phase: "ppl",
      });
    });
  }

  // Upper/Lower weeks: Mon, Tue, Thu, Fri for the last four weeks + this week.
  for (const weeksAgo of [4, 3, 2, 1, 0]) {
    const weekStart = subWeeks(thisMonday, weeksAgo);
    const offsets = [0, 1, 3, 4];
    offsets.forEach((dayOffset, i) => {
      schedule.push({
        date: addDays(weekStart, dayOffset),
        workout: ulWorkouts[i],
        weeksAgo,
        phase: "ul",
      });
    });
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sessions = schedule
    .filter((entry) => entry.date.getTime() <= today.getTime())
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  console.log(`Creating ${sessions.length} completed sessions…`);

  /** Exposition count per exercise drives gradual load progression. */
  const exposures = new Map();
  const bestE1rm = new Map();
  let totalSets = 0;
  let totalPrs = 0;

  for (let s = 0; s < sessions.length; s++) {
    const entry = sessions[s];
    const workout = entry.workout;
    const exerciseRows = workout.exercises;

    // Set offsets in minutes, and the generated logs.
    let minuteCursor = 7;
    const logs = [];
    const prsThisSession = [];

    for (let e = 0; e < exerciseRows.length; e++) {
      const row = exerciseRows[e];
      const exercise = [...exerciseByKey.values()].find(
        (item) => item.id === row.exerciseId
      );
      if (!exercise) throw new Error("Unknown exercise in template");
      const base = exercise.base ?? 20;
      const exposureCount = exposures.get(exercise.id) ?? 0;

      let workingWeight;
      if (base === 0) {
        workingWeight = 0;
      } else {
        // Slow, realistic progression: 1% per exposure, rounded to 2.5 kg.
        workingWeight = roundTo(base * (1 + exposureCount * 0.01));
      }

      const targetSets = row.targetSets;
      const warmups = e === 0 ? 2 : 0;

      for (let w = 0; w < warmups; w++) {
        const weight = roundTo(workingWeight * (w === 0 ? 0.5 : 0.72));
        logs.push({
          exerciseId: exercise.id,
          setNumber: w + 1,
          weight: Math.max(weight, 0),
          reps: w === 0 ? 8 : 5,
          rpe: null,
          isWarmup: true,
          isPr: false,
          offsetMinutes: minuteCursor,
        });
        minuteCursor += 2;
      }

      const setCount = targetSets;
      for (let i = 0; i < setCount; i++) {
        const reps = Math.max(
          row.repsMin,
          row.repsMax - Math.floor(i === 0 ? 0 : i * 0.8) + (rand() > 0.68 ? 1 : 0)
        );
        const weight = workingWeight;
        const rpe = Math.min(10, row.rpeMin + (i >= setCount - 1 ? 0.5 : 0) + (rand() > 0.8 ? 0.5 : 0));
        logs.push({
          exerciseId: exercise.id,
          setNumber: warmups + i + 1,
          weight,
          reps,
          rpe,
          isWarmup: false,
          isPr: false,
          offsetMinutes: minuteCursor,
        });
        minuteCursor += Math.round((row.restSeconds + 45) / 60);
      }

      exposures.set(exercise.id, exposureCount + 1);
    }

    // Mark PRs: only the best estimated-1RM working set of each exercise can PR.
    const byExercise = new Map();
    for (const log of logs) {
      if (log.isWarmup || log.weight === 0) continue;
      const prev = byExercise.get(log.exerciseId);
      const value = e1rm(log.weight, log.reps);
      if (!prev || value > prev.value) {
        byExercise.set(log.exerciseId, { value, log });
      }
    }
    for (const [exerciseId, best] of byExercise) {
      const previousBest = bestE1rm.get(exerciseId) ?? 0;
      if (best.value > previousBest * 1.002) {
        best.log.isPr = true;
        bestE1rm.set(exerciseId, best.value);
        prsThisSession.push(best.log);
      }
    }

    const durationMinutes = Math.max(48, Math.round(minuteCursor - 7 + 4));
    const durationSeconds = durationMinutes * 60;
    let startedAt;
    if (isSameDay(entry.date, now)) {
      startedAt = addMinutes(now, -(durationMinutes + 22));
    } else {
      startedAt = setMinutes(setHours(entry.date, 18), 15);
    }
    const completedAt = addMinutes(startedAt, durationMinutes);

    const session = await prisma.session.create({
      data: {
        workoutId: workout.id,
        name: workout.name,
        focus: workout.template.focus,
        startedAt,
        completedAt,
        durationSeconds,
        setLogs: {
          create: logs.map((log) => ({
            exerciseId: log.exerciseId,
            setNumber: log.setNumber,
            weight: log.weight,
            reps: log.reps,
            rpe: log.rpe,
            isWarmup: log.isWarmup,
            isPr: log.isPr,
            completedAt: addMinutes(startedAt, log.offsetMinutes),
          })),
        },
      },
    });

    totalSets += logs.filter((l) => !l.isWarmup).length;
    totalPrs += prsThisSession.length;
    console.log(
      `  ✓ ${session.name} · ${entry.date.toISOString().slice(0, 10)} · ${logs.length} sets`
    );
  }

  console.log("");
  console.log("Seed complete");
  console.log(`  Programs: ${ul.name}, ${pplProgram.name}, ${custom.name}`);
  console.log(`  Exercises: ${exercises.length}`);
  console.log(`  Sessions: ${sessions.length}`);
  console.log(`  Working sets: ${totalSets}`);
  console.log(`  PR sets: ${totalPrs}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
