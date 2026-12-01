"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  History,
  Minus,
  RotateCcw,
  Scale,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { useApp } from "./app-provider";
import { PageHeader } from "./page-header";
import { CheckInModal } from "./check-in-modal";
import {
  Badge,
  Button,
  Card,
  Field,
  Segmented,
  Toggle,
  cn,
} from "./ui";
import {
  buildTargets,
  estimateCurrentTdee,
  formulaTdee,
  getDayTargetInfo,
  goalProjection,
  latestTrendWeight,
  MACRO_META,
} from "@/lib/nutrition/nutrition";
import {
  ACTIVITY_LEVELS,
  COACHING_MODES,
  WEEKDAYS,
} from "@/lib/nutrition/constants";
import {
  addDaysToKey,
  daysSince,
  formatDate,
  humanDate,
  todayKey,
} from "@/lib/nutrition/dates";
import {
  clamp,
  displayToKg,
  formatKg,
  formatNumber,
  kgToDisplay,
  round,
  signed,
} from "@/lib/nutrition/format";
import type { CoachingMode, Goal, Profile, Targets } from "@/lib/nutrition/types";

const GOAL_OPTIONS: Array<{
  value: Goal;
  label: string;
  detail: string;
  icon: typeof TrendingDown;
}> = [
  {
    value: "cut",
    label: "Fat loss",
    detail: "Reveal the muscle",
    icon: TrendingDown,
  },
  {
    value: "maintain",
    label: "Maintain",
    detail: "Hold the line",
    icon: Minus,
  },
  {
    value: "gain",
    label: "Muscle gain",
    detail: "Build with intent",
    icon: TrendingUp,
  },
];

const MODE_DETAILS: Record<CoachingMode, string> = {
  coached: "Your targets update automatically after each weekly check-in.",
  collaborative: "You see the recommendation and decide whether to apply it.",
  manual: "You own the targets. Analytics update, numbers stay put.",
};

const MODE_BADGES: Record<CoachingMode, "violet" | "sky" | "muted"> = {
  coached: "violet",
  collaborative: "sky",
  manual: "muted",
};

function SectionCard({
  title,
  description,
  step,
  children,
  className,
}: {
  title: string;
  description: string;
  step: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("p-4 sm:p-5", className)}>
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.025] font-mono text-[10px] text-zinc-500">
          {step}
        </span>
        <div>
          <h2 className="text-[13px] font-semibold text-zinc-100">{title}</h2>
          <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-600">{description}</p>
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function GoalCard({
  option,
  selected,
  onClick,
}: {
  option: (typeof GOAL_OPTIONS)[number];
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = option.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-start overflow-hidden rounded-xl border p-3 text-left transition-all duration-150 sm:p-3.5",
        selected
          ? "border-violet-400/30 bg-violet-400/[0.075] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
          : "border-white/[0.065] bg-white/[0.018] hover:border-white/[0.12] hover:bg-white/[0.03]",
      )}
    >
      {selected ? (
        <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-violet-300 text-[#14131a]">
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      ) : null}
      <span
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-lg",
          selected ? "bg-violet-300/15 text-violet-200" : "bg-white/[0.04] text-zinc-500",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <p className={cn("mt-2.5 text-[11px] font-medium", selected ? "text-zinc-100" : "text-zinc-300")}>
        {option.label}
      </p>
      <p className="mt-0.5 text-[9px] text-zinc-600">{option.detail}</p>
    </button>
  );
}

function TargetLine({
  label,
  value,
  color,
  unit = "g",
}: {
  label: string;
  value: number;
  color: string;
  unit?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.055] bg-white/[0.018] px-3 py-2">
      <span className="flex items-center gap-2 text-[10px] text-zinc-500">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className="tabular text-[12px] font-medium text-zinc-300">
        {formatNumber(value)}
        <span className="ml-0.5 text-[9px] font-normal text-zinc-600">{unit}</span>
      </span>
    </div>
  );
}

export function CoachPage() {
  const { state, saveProfileAndTargets, resetDemo, toast } = useApp();
  const profile = state.profile;
  const [goal, setGoal] = useState<Goal>(profile.goal);
  const [rateMag, setRateMag] = useState(Math.abs(profile.ratePct) || 0.3);
  const [goalWeight, setGoalWeight] = useState(
    round(kgToDisplay(profile.goalWeightKg, profile.unitPreference), 1),
  );
  const [unit, setUnit] = useState(profile.unitPreference);
  const [sex, setSex] = useState(profile.sex);
  const [age, setAge] = useState(profile.age);
  const [heightCm, setHeightCm] = useState(profile.heightCm);
  const [activityFactor, setActivityFactor] = useState(profile.activityFactor);
  const [proteinPerKg, setProteinPerKg] = useState(profile.proteinPerKg);
  const [fatPerKg, setFatPerKg] = useState(profile.fatPerKg);
  const [mode, setMode] = useState<CoachingMode>(profile.mode);
  const [cyclingEnabled, setCyclingEnabled] = useState(profile.carbCycling.enabled);
  const [highDays, setHighDays] = useState<number[]>(profile.carbCycling.highDays);
  const [carbSwing, setCarbSwing] = useState(profile.carbCycling.carbSwingPct);
  const [manualTargets, setManualTargets] = useState<Targets>(state.targets);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  const latestCheckIn = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const checkInDue = !latestCheckIn || daysSince(latestCheckIn.date) >= 7;
  const currentWeight = latestTrendWeight(state.weighIns) ?? profile.goalWeightKg;
  const estimatedTdee = estimateCurrentTdee(state);
  const ratePct = goal === "maintain" ? 0 : goal === "cut" ? -rateMag : rateMag;

  const draftProfile: Profile = {
    ...profile,
    goal,
    ratePct,
    goalWeightKg: displayToKg(goalWeight, unit),
    sex,
    age,
    heightCm,
    activityFactor,
    proteinPerKg,
    fatPerKg,
    mode,
    unitPreference: unit,
    carbCycling: {
      enabled: cyclingEnabled && highDays.length > 0,
      highDays,
      carbSwingPct: carbSwing,
    },
  };

  const calculatedTargets = buildTargets(draftProfile, currentWeight, estimatedTdee);
  const displayedTargets = mode === "manual" ? manualTargets : calculatedTargets;
  const baselineTdee = formulaTdee(draftProfile, currentWeight);
  const weeklyKg = (ratePct / 100) * currentWeight;
  const weeklyDisplay = unit === "lb" ? weeklyKg * 2.20462 : weeklyKg;
  const goalWeightKg = displayToKg(goalWeight, unit);
  const weeksToGoal =
    goal !== "maintain" && goalWeightKg > 0 && weeklyKg !== 0
      ? Math.abs((goalWeightKg - currentWeight) / weeklyKg)
      : null;
  const targetDelta = displayedTargets.calories - state.targets.calories;
  const manualMacroCalories =
    manualTargets.protein * 4 + manualTargets.carbs * 4 + manualTargets.fat * 9;
  const highTargets = highDays.length
    ? getDayTargetInfo(
        calculatedTargets,
        draftProfile,
        (() => {
          for (let offset = 0; offset < 7; offset += 1) {
            const date = addDaysToKey(todayKey(), offset);
            const day = new Date(`${date}T12:00:00`).getDay();
            if (highDays.includes(day)) return date;
          }
          return todayKey();
        })(),
      )
    : null;

  const valid =
    goalWeight > 0 &&
    age >= 14 &&
    age <= 100 &&
    heightCm >= 120 &&
    heightCm <= 230 &&
    (!cyclingEnabled || highDays.length > 0) &&
    (mode !== "manual" || displayedTargets.calories > 0);

  useEffect(() => {
    setGoal(profile.goal);
    setRateMag(Math.abs(profile.ratePct) || 0.3);
    setGoalWeight(round(kgToDisplay(profile.goalWeightKg, profile.unitPreference), 1));
    setUnit(profile.unitPreference);
    setSex(profile.sex);
    setAge(profile.age);
    setHeightCm(profile.heightCm);
    setActivityFactor(profile.activityFactor);
    setProteinPerKg(profile.proteinPerKg);
    setFatPerKg(profile.fatPerKg);
    setMode(profile.mode);
    setCyclingEnabled(profile.carbCycling.enabled);
    setHighDays(profile.carbCycling.highDays);
    setCarbSwing(profile.carbCycling.carbSwingPct);
    setManualTargets(state.targets);
    setDirty(false);
  }, [state.createdAt]); // eslint-disable-line react-hooks/exhaustive-deps

  function markDirty() {
    setDirty(true);
  }

  function changeGoal(next: Goal) {
    setGoal(next);
    markDirty();
  }

  function changeUnit(nextUnit: "kg" | "lb") {
    if (nextUnit === unit) return;
    const kg = displayToKg(goalWeight, unit);
    setUnit(nextUnit);
    setGoalWeight(round(kgToDisplay(kg, nextUnit), 1));
    markDirty();
  }

  function save() {
    if (!valid) return;
    const targets = mode === "manual" ? manualTargets : calculatedTargets;
    saveProfileAndTargets(draftProfile, targets);
    setDirty(false);
    toast(
      "Plan updated",
      mode === "manual"
        ? "Your manual targets are set. Automatic coaching is off."
        : `${targets.calories} kcal · ${targets.protein}P / ${targets.carbs}C / ${targets.fat}F`,
    );
  }

  function handleReset() {
    const confirmed = window.confirm(
      "Reset everything? This clears your local log and restores the 21-day demo.",
    );
    if (!confirmed) return;
    resetDemo();
    toast("Demo reset", "A fresh 21-day history has been restored.");
  }

  function updateManual(patch: Partial<Targets>) {
    setManualTargets((current) => ({ ...current, ...patch }));
    markDirty();
  }

  const history = [...state.checkIns].sort((a, b) => b.date.localeCompare(a.date));
  const recentChanges = history.slice(0, 3);
  const sliderProgress = ((rateMag - 0.1) / 0.4) * 100;
  const expectedDirection = goal === "cut" ? "lose" : goal === "gain" ? "gain" : "hold";

  return (
    <div className="pb-16 lg:pb-0">
      <PageHeader
        eyebrow={
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-violet-300/80" />
            Coaching · weekly calibration
          </>
        }
        title="Your coach, calibrated."
        description="Set the direction. The model calculates the energy and macros, then recalibrates as your real expenditure reveals itself."
        actions={
          <Button size="md" onClick={() => setCheckInOpen(true)}>
            <Sparkles className="h-4 w-4" />
            Weekly check-in
            {checkInDue ? <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-200" /> : null}
          </Button>
        }
      />

      <div className="relative mb-5 overflow-hidden rounded-2xl border border-white/[0.075] bg-[#14171d] p-4 card-glow sm:p-5">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                checkInDue
                  ? "border-amber-300/15 bg-amber-300/[0.07] text-amber-200"
                  : "border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-200",
              )}
            >
              {checkInDue ? <Sparkles className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[13px] font-semibold text-zinc-100">
                  {checkInDue ? "Your week is ready to review." : "Plan calibrated for the week."}
                </h2>
                <Badge tone={checkInDue ? "amber" : "emerald"}>
                  {checkInDue ? "Check-in due" : "On schedule"}
                </Badge>
              </div>
              <p className="mt-1 max-w-lg text-[10px] leading-relaxed text-zinc-500">
                {checkInDue
                  ? "We have at least seven days of intake and trend weight. Take five minutes to update your estimated burn and targets."
                  : `Last review ${latestCheckIn ? formatDate(latestCheckIn.date, "MMM d") : "not yet"}. Next review in ${Math.max(0, 7 - daysSince(latestCheckIn!.date))} days.`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-5 sm:gap-7">
            <div>
              <p className="text-[8px] uppercase tracking-[0.12em] text-zinc-600">Est. burn</p>
              <p className="tabular mt-1 text-[14px] font-semibold text-zinc-200">{formatNumber(estimatedTdee)}</p>
            </div>
            <div>
              <p className="text-[8px] uppercase tracking-[0.12em] text-zinc-600">Current target</p>
              <p className="tabular mt-1 text-[14px] font-semibold text-zinc-200">{formatNumber(state.targets.calories)}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setCheckInOpen(true)}>
              Review
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-4">
          <SectionCard
            step="01"
            title="Direction & pace"
            description="Pick a body-composition goal and how quickly you want to move."
          >
            <div className="grid grid-cols-3 gap-2">
              {GOAL_OPTIONS.map((option) => (
                <GoalCard
                  key={option.value}
                  option={option}
                  selected={goal === option.value}
                  onClick={() => changeGoal(option.value)}
                />
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-[10px] font-medium text-zinc-400">Target rate</p>
                  <p className="mt-1 text-[10px] text-zinc-600">
                    {goal === "maintain"
                      ? "Maintenance — around your estimated burn"
                      : `Aim to ${expectedDirection} ${Math.abs(weeklyDisplay).toFixed(2)} ${unit} per week`}
                  </p>
                </div>
                <p className="tabular text-[18px] font-semibold tracking-[-0.03em] text-violet-200">
                  {goal === "maintain" ? "0.00%" : `${signed(goal === "cut" ? -rateMag : rateMag, 2)}%`}
                  <span className="ml-1 text-[9px] font-normal text-zinc-600">bodyweight / wk</span>
                </p>
              </div>
              {goal !== "maintain" ? (
                <>
                  <input
                    type="range"
                    min="0.1"
                    max="0.5"
                    step="0.05"
                    value={rateMag}
                    onChange={(event) => {
                      setRateMag(Number(event.target.value));
                      markDirty();
                    }}
                    className="range-accent mt-3"
                    style={
                      {
                        "--range-progress": `${sliderProgress}%`,
                        "--range-color": "#b7a4ff",
                      } as CSSProperties
                    }
                    aria-label="Weekly bodyweight change rate"
                  />
                  <div className="flex justify-between text-[8px] uppercase tracking-[0.12em] text-zinc-700">
                    <span>0.10% · slow</span>
                    <span>0.50% · aggressive</span>
                  </div>
                </>
              ) : (
                <div className="mt-3 flex items-center gap-2 text-[10px] text-zinc-600">
                  <Minus className="h-3.5 w-3.5 text-emerald-300/60" />
                  Energy target matches your current estimated expenditure.
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard
            step="02"
            title="Body & activity"
            description="Used for the initial formula and as context for your adaptive estimate."
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Goal weight" hint={unit}>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={goalWeight}
                    onChange={(event) => {
                      setGoalWeight(Number(event.target.value));
                      markDirty();
                    }}
                    className="input input-no-spinner h-10 pr-10 font-mono tabular"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-600">
                    {unit}
                  </span>
                </div>
              </Field>
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.09em] text-zinc-500">Units</p>
                <Segmented
                  value={unit}
                  onChange={changeUnit}
                  options={[
                    { value: "kg", label: "Kilograms" },
                    { value: "lb", label: "Pounds" },
                  ]}
                />
              </div>
              <Field label="Biological sex">
                <Segmented
                  value={sex}
                  onChange={(next) => {
                    setSex(next);
                    markDirty();
                  }}
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                  ]}
                />
              </Field>
              <Field label="Age">
                <div className="relative">
                  <input
                    type="number"
                    min="14"
                    max="100"
                    value={age}
                    onChange={(event) => {
                      setAge(Number(event.target.value));
                      markDirty();
                    }}
                    className="input input-no-spinner h-10 pr-10 font-mono tabular"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-600">yrs</span>
                </div>
              </Field>
              <Field label="Height">
                <div className="relative">
                  <input
                    type="number"
                    min="120"
                    max="230"
                    value={heightCm}
                    onChange={(event) => {
                      setHeightCm(Number(event.target.value));
                      markDirty();
                    }}
                    className="input input-no-spinner h-10 pr-10 font-mono tabular"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-zinc-600">cm</span>
                </div>
              </Field>
              <Field label="Activity level">
                <div className="relative">
                  <select
                    value={activityFactor}
                    onChange={(event) => {
                      setActivityFactor(Number(event.target.value));
                      markDirty();
                    }}
                    className="input h-10 appearance-none pr-8 [color-scheme:dark]"
                  >
                    {ACTIVITY_LEVELS.map((level) => (
                      <option key={level.value} value={level.value}>
                        {level.label} · {level.detail}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                </div>
              </Field>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-white/[0.05] bg-white/[0.015] px-3 py-2 text-[9px] text-zinc-600">
              <span>
                Current trend weight: <span className="text-zinc-300">{formatKg(currentWeight, unit)}</span>
              </span>
              <span>
                Formula baseline: <span className="text-zinc-400">{formatNumber(baselineTdee)} kcal</span>
              </span>
              <span className="text-zinc-700">Real measurements take over after 7 days.</span>
            </div>
          </SectionCard>

          <SectionCard
            step="03"
            title="Coaching style & macros"
            description="How much autonomy you want, and how your macros are built."
          >
            <Segmented
              value={mode}
              onChange={(next) => {
                setMode(next);
                if (next === "manual") setManualTargets(state.targets);
                markDirty();
              }}
              options={[
                { value: "coached", label: "Coached" },
                { value: "collaborative", label: "Collaborative" },
                { value: "manual", label: "Manual" },
              ]}
            />
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.018] px-3 py-2.5">
              <Badge tone={MODE_BADGES[mode]} className="mt-0.5">
                {mode}
              </Badge>
              <p className="text-[10px] leading-relaxed text-zinc-500">{MODE_DETAILS[mode]}</p>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[10px] font-medium uppercase tracking-[0.09em] text-zinc-500">Protein</p>
                  <p className="tabular text-[11px] text-emerald-200">
                    {proteinPerKg.toFixed(1)} g/kg
                    <span className="ml-1 text-[9px] text-zinc-600">
                      · {formatNumber(proteinPerKg * currentWeight)} g
                    </span>
                  </p>
                </div>
                <input
                  type="range"
                  min="1.4"
                  max="2.6"
                  step="0.1"
                  value={proteinPerKg}
                  onChange={(event) => {
                    setProteinPerKg(Number(event.target.value));
                    markDirty();
                  }}
                  className="range-accent mt-2"
                  style={
                    {
                      "--range-progress": `${((proteinPerKg - 1.4) / 1.2) * 100}%`,
                      "--range-color": "#34d399",
                    } as CSSProperties
                  }
                  aria-label="Protein grams per kilogram"
                />
                <p className="mt-0.5 text-[8px] text-zinc-700">
                  Muscle retention sits around 1.6–2.2 g/kg.
                </p>
              </div>
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-[10px] font-medium uppercase tracking-[0.09em] text-zinc-500">Fat floor</p>
                  <p className="tabular text-[11px] text-indigo-200">
                    {fatPerKg.toFixed(1)} g/kg
                    <span className="ml-1 text-[9px] text-zinc-600">
                      · {formatNumber(fatPerKg * currentWeight)} g
                    </span>
                  </p>
                </div>
                <input
                  type="range"
                  min="0.6"
                  max="1.2"
                  step="0.1"
                  value={fatPerKg}
                  onChange={(event) => {
                    setFatPerKg(Number(event.target.value));
                    markDirty();
                  }}
                  className="range-accent mt-2"
                  style={
                    {
                      "--range-progress": `${((fatPerKg - 0.6) / 0.6) * 100}%`,
                      "--range-color": "#818cf8",
                    } as CSSProperties
                  }
                  aria-label="Fat grams per kilogram"
                />
                <p className="mt-0.5 text-[8px] text-zinc-700">
                  Remaining calories become carbohydrate — your training fuel.
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            step="04"
            title="Carb cycling"
            description="Shift carbohydrates toward harder training days without changing the weekly average."
          >
            <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
              <div>
                <p className="text-[11px] font-medium text-zinc-300">High / low carb days</p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-zinc-600">
                  Protein and fat stay fixed. Calories flex with carbs.
                </p>
              </div>
              <Toggle
                checked={cyclingEnabled}
                onChange={(next) => {
                  setCyclingEnabled(next);
                  if (next && highDays.length === 0) setHighDays([3, 6]);
                  markDirty();
                }}
                label="Enable carb cycling"
              />
            </div>

            {cyclingEnabled ? (
              <div className="mt-3 space-y-3">
                <div>
                  <p className="mb-1.5 text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">
                    High-carb training days
                  </p>
                  <div className="grid grid-cols-7 gap-1">
                    {WEEKDAYS.map((day) => {
                      const active = highDays.includes(day.value);
                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => {
                            setHighDays((current) =>
                              active
                                ? current.filter((value) => value !== day.value)
                                : [...current, day.value],
                            );
                            markDirty();
                          }}
                          aria-pressed={active}
                          className={cn(
                            "h-8 rounded-lg border text-[9px] font-medium transition",
                            active
                              ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
                              : "border-white/[0.065] bg-white/[0.018] text-zinc-600 hover:bg-white/[0.04] hover:text-zinc-300",
                          )}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                  {highDays.length === 0 ? (
                    <p className="mt-2 text-[9px] text-amber-200/60">
                      Choose at least one high day to turn the cycle on.
                    </p>
                  ) : null}
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">
                        Carb swing
                      </p>
                      <p className="mt-1 text-[9px] text-zinc-600">
                        {highTargets ? (
                          <>
                            High days{" "}
                            <span className="tabular text-amber-200/80">
                              +{highTargets.carbDelta}g carbs
                            </span>{" "}
                            · other days{" "}
                            <span className="tabular text-sky-200/70">
                              {formatNumber(
                                getDayTargetInfo(
                                  calculatedTargets,
                                  draftProfile,
                                  (() => {
                                    for (let offset = 0; offset < 7; offset += 1) {
                                      const date = addDaysToKey(todayKey(), offset);
                                      const day = new Date(`${date}T12:00:00`).getDay();
                                      if (!highDays.includes(day)) return date;
                                    }
                                    return todayKey();
                                  })(),
                                ).targets.carbs - calculatedTargets.carbs,
                              )}
                              g
                            </span>
                          </>
                        ) : (
                          "Select high days to preview the split."
                        )}
                      </p>
                    </div>
                    <p className="tabular text-[11px] text-zinc-300">{carbSwing}%</p>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="35"
                    step="1"
                    value={carbSwing}
                    onChange={(event) => {
                      setCarbSwing(Number(event.target.value));
                      markDirty();
                    }}
                    className="range-accent mt-2"
                    style={
                      {
                        "--range-progress": `${((carbSwing - 10) / 25) * 100}%`,
                        "--range-color": "#fbbf24",
                      } as CSSProperties
                    }
                    aria-label="Carb swing percentage"
                  />
                  <p className="mt-1 text-[8px] text-zinc-700">
                    The weekly calorie average is preserved. High days add carbs; low days remove them.
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-[9px] text-zinc-700">
                Off: a consistent carbohydrate target every day.
              </p>
            )}
          </SectionCard>

          <SectionCard
            step="05"
            title="Check-in history"
            description="A record of how your targets have adapted to real expenditure."
          >
            {recentChanges.length > 0 ? (
              <div className="space-y-2">
                {recentChanges.map((checkIn) => (
                  <div
                    key={checkIn.id}
                    className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/[0.06] bg-white/[0.025] text-zinc-500">
                          <History className="h-3 w-3" />
                        </span>
                        <div>
                          <p className="text-[10px] font-medium text-zinc-300">
                            {humanDate(checkIn.date)}
                            <span className="ml-2 text-[8px] font-normal uppercase tracking-wider text-zinc-600">
                              {checkIn.mode}
                            </span>
                          </p>
                          <p className="text-[8px] text-zinc-600">
                            {checkIn.daysLogged} days logged · {formatNumber(checkIn.estimatedTdee)} kcal expenditure
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="tabular text-[10px] text-zinc-300">
                          {formatNumber(checkIn.previousTargets.calories)}
                          <ArrowRight className="mx-1 inline h-2.5 w-2.5 text-zinc-700" />
                          {formatNumber(checkIn.newTargets.calories)} kcal
                        </p>
                        <p className="mt-0.5 text-[8px] text-zinc-600">
                          {checkIn.applied ? "Applied automatically" : "Targets kept"}
                        </p>
                      </div>
                    </div>
                    {checkIn.note ? (
                      <p className="mt-2 border-t border-white/[0.05] pt-2 text-[9px] leading-relaxed text-zinc-600">
                        {checkIn.note}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-zinc-600">Your first check-in will appear here.</p>
            )}
          </SectionCard>

          <div className="flex flex-col gap-3 rounded-xl border border-white/[0.05] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <RotateCcw className="h-3.5 w-3.5 text-zinc-600" />
              <p className="text-[9px] leading-relaxed text-zinc-600">
                Local-only data. Reset restores the 21-day demo and clears every change.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="shrink-0 self-start rounded-lg border border-white/[0.06] px-2.5 py-1.5 text-[9px] font-medium text-zinc-500 transition hover:border-white/[0.12] hover:text-zinc-200 sm:self-auto"
            >
              Reset demo data
            </button>
          </div>
        </div>

        <aside className="lg:sticky lg:top-4">
          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.06] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-300/[0.06] text-violet-300">
                    <Target className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h2 className="text-[12px] font-semibold text-zinc-100">Live plan preview</h2>
                    <p className="text-[9px] text-zinc-600">
                      {mode === "manual" ? "Your numbers, your call" : "Recalculated from your inputs"}
                    </p>
                  </div>
                </div>
                {dirty ? <Badge tone="amber">Unsaved</Badge> : <Badge tone="muted">Live</Badge>}
              </div>

              <div className="mt-4">
                <p className="text-[9px] font-medium uppercase tracking-[0.1em] text-zinc-600">
                  {mode === "manual" ? "Manual daily target" : "Recommended daily target"}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <p className="tabular text-[34px] font-semibold leading-none tracking-[-0.055em] text-zinc-50">
                    {formatNumber(displayedTargets.calories)}
                  </p>
                  <span className="text-[11px] text-zinc-600">kcal</span>
                  {targetDelta !== 0 ? (
                    <span className="ml-auto rounded-md border border-violet-300/15 bg-violet-300/[0.06] px-1.5 py-0.5 text-[9px] tabular text-violet-200/70">
                      {signed(targetDelta)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="space-y-3 p-4">
              {mode === "manual" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Calories">
                      <input
                        type="number"
                        value={manualTargets.calories}
                        onChange={(event) => updateManual({ calories: Number(event.target.value) })}
                        className="input input-no-spinner h-9 font-mono text-[12px] tabular"
                      />
                    </Field>
                    <Field label="Fiber">
                      <input
                        type="number"
                        value={manualTargets.fiber}
                        onChange={(event) => updateManual({ fiber: Number(event.target.value) })}
                        className="input input-no-spinner h-9 font-mono text-[12px] tabular"
                      />
                    </Field>
                    <Field label="Protein">
                      <input
                        type="number"
                        value={manualTargets.protein}
                        onChange={(event) => updateManual({ protein: Number(event.target.value) })}
                        className="input input-no-spinner h-9 font-mono text-[12px] tabular"
                      />
                    </Field>
                    <Field label="Carbs">
                      <input
                        type="number"
                        value={manualTargets.carbs}
                        onChange={(event) => updateManual({ carbs: Number(event.target.value) })}
                        className="input input-no-spinner h-9 font-mono text-[12px] tabular"
                      />
                    </Field>
                    <Field label="Fat">
                      <input
                        type="number"
                        value={manualTargets.fat}
                        onChange={(event) => updateManual({ fat: Number(event.target.value) })}
                        className="input input-no-spinner h-9 font-mono text-[12px] tabular"
                      />
                    </Field>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-white/[0.055] bg-white/[0.018] px-2.5 py-2 text-[9px] text-zinc-600">
                    <span>Macro total {formatNumber(manualMacroCalories)} kcal</span>
                    <button
                      type="button"
                      onClick={() => {
                        setManualTargets(calculatedTargets);
                        markDirty();
                      }}
                      className="font-medium text-violet-300/80 transition hover:text-violet-200"
                    >
                      Use suggestion
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <TargetLine label="Protein" value={displayedTargets.protein} color={MACRO_META.protein.color} />
                  <TargetLine label="Carbs" value={displayedTargets.carbs} color={MACRO_META.carbs.color} />
                  <TargetLine label="Fat" value={displayedTargets.fat} color={MACRO_META.fat.color} />
                  <TargetLine label="Fiber" value={displayedTargets.fiber} color={MACRO_META.fiber.color} />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 border-t border-white/[0.055] pt-3">
                <div>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-zinc-600">Est. burn</p>
                  <p className="tabular mt-1 text-[11px] text-zinc-300">{formatNumber(estimatedTdee)} kcal</p>
                </div>
                <div>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-zinc-600">Target balance</p>
                  <p className="tabular mt-1 text-[11px] text-zinc-300">
                    {signed(displayedTargets.calories - estimatedTdee)} kcal
                  </p>
                </div>
                <div>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-zinc-600">Pace</p>
                  <p className="tabular mt-1 text-[11px] text-zinc-300">
                    {goal === "maintain" ? "Maintain" : `${signed(weeklyDisplay, 2)} ${unit}/wk`}
                  </p>
                </div>
                <div>
                  <p className="text-[8px] uppercase tracking-[0.1em] text-zinc-600">Goal ETA</p>
                  <p className="tabular mt-1 text-[11px] text-zinc-300">
                    {weeksToGoal != null
                      ? `${Math.ceil(weeksToGoal)} wk`
                      : goal === "maintain"
                        ? "Hold"
                        : "Set weight"}
                  </p>
                </div>
              </div>

              {cyclingEnabled && highDays.length > 0 ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300/10 bg-amber-300/[0.035] px-2.5 py-2 text-[9px] leading-relaxed text-amber-100/55">
                  <Utensils className="mt-0.5 h-3 w-3 shrink-0" />
                  High days add {highTargets?.carbDelta ?? 0} g carbs. Other days drop to balance the
                  week.
                </div>
              ) : null}

              {mode === "coached" ? (
                <div className="flex items-start gap-2 rounded-lg border border-violet-300/10 bg-violet-300/[0.035] px-2.5 py-2 text-[9px] leading-relaxed text-violet-100/55">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                  Coached mode applies weekly adjustments automatically.
                </div>
              ) : null}

              <Button className="w-full" size="lg" onClick={save} disabled={!valid || !dirty}>
                <Check className="h-4 w-4" />
                {dirty ? "Save plan changes" : "Plan saved"}
              </Button>
              {!valid ? (
                <p className="text-center text-[9px] text-amber-200/60">
                  Check your goal weight, age, height, and high-carb days.
                </p>
              ) : (
                <p className="text-center text-[8px] text-zinc-700">
                  {mode === "manual"
                    ? "Manual targets are never changed by a check-in."
                    : "Your weekly check-in can calibrate these numbers."}
                </p>
              )}

              <button
                type="button"
                onClick={() => setCheckInOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 border-t border-white/[0.055] pt-3 text-[9px] font-medium text-zinc-600 transition hover:text-zinc-300"
              >
                Open weekly check-in
                <ArrowRight className="h-2.5 w-2.5" />
              </button>
            </div>
          </Card>

          <div className="mt-3 hidden items-center justify-center gap-1.5 text-[8px] text-zinc-700 lg:flex">
            <Scale className="h-2.5 w-2.5" />
            Goals are estimates, not medical advice.
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(70px+env(safe-area-inset-bottom))] z-30 border-t border-white/[0.07] bg-[#111419]/95 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div>
            <p className="text-[8px] uppercase tracking-[0.1em] text-zinc-600">Daily target</p>
            <p className="tabular text-[15px] font-semibold text-zinc-100">
              {formatNumber(displayedTargets.calories)}
              <span className="ml-1 text-[9px] font-normal text-zinc-600">kcal</span>
            </p>
          </div>
          <Button size="md" onClick={save} disabled={!valid || !dirty} className="min-w-[132px]">
            <Check className="h-3.5 w-3.5" />
            {dirty ? "Save plan" : "Saved"}
          </Button>
        </div>
      </div>

      <CheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
}
