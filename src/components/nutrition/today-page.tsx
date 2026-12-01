"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChefHat,
  Coffee,
  Cookie,
  Copy,
  Flame,
  Moon,
  Plus,
  Scale,
  Sparkles,
  Sun,
  Trash2,
  TrendingDown,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "./app-provider";
import { DateStrip } from "./date-strip";
import { LogFoodSheet } from "./log-food-sheet";
import { QuickAddSheet } from "./quick-add-sheet";
import { RecipeBuilderSheet } from "./recipe-builder-sheet";
import { WeighInSheet } from "./weigh-in-sheet";
import { CheckInModal } from "./check-in-modal";
import { SmartMealImprover } from "./smart-meal-improver";
import { MacroRemaining } from "./macro-remaining";
import { PageHeader } from "./page-header";
import {
  Badge,
  Button,
  Card,
  ProgressBar,
  Ring,
  cn,
} from "./ui";
import {
  actualWeeklyRate,
  computeDailyTrends,
  dayNutrients,
  entryAmountLabel,
  estimateCurrentTdee,
  getDayTargetInfo,
  getEntriesForDate,
  getMealEntries,
  goalProjection,
  latestScaleWeight,
  latestTrendWeight,
  MACRO_META,
  MEAL_META,
  previousTdee,
} from "@/lib/nutrition/nutrition";
import {
  addDaysToKey,
  daysSince,
  formatDate,
  formatLongDate,
  greeting,
  humanDate,
  isToday,
  todayKey,
} from "@/lib/nutrition/dates";
import { clamp, formatKg, formatNumber, kgToDisplay, pct, signed } from "@/lib/nutrition/format";
import type { FoodEntry, MealSlot, Targets } from "@/lib/nutrition/types";

const MEAL_VISUALS: Record<
  MealSlot,
  { icon: LucideIcon; iconClass: string; railClass: string }
> = {
  breakfast: {
    icon: Coffee,
    iconClass: "border-amber-300/15 bg-amber-300/[0.08] text-amber-200",
    railClass: "text-amber-300/70",
  },
  lunch: {
    icon: Sun,
    iconClass: "border-emerald-300/15 bg-emerald-300/[0.07] text-emerald-200",
    railClass: "text-emerald-300/70",
  },
  dinner: {
    icon: Moon,
    iconClass: "border-violet-300/15 bg-violet-300/[0.07] text-violet-200",
    railClass: "text-violet-300/70",
  },
  snacks: {
    icon: Cookie,
    iconClass: "border-sky-300/15 bg-sky-300/[0.07] text-sky-200",
    railClass: "text-sky-300/70",
  },
};

function preferredMeal(): MealSlot {
  const hour = new Date().getHours();
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snacks";
}

function formatTime(time: string): string {
  const [hourText, minuteText] = time.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return time;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function cycleLabel(kind: "high" | "low" | "none"): string {
  return kind === "high" ? "High-carb day" : kind === "low" ? "Low-carb day" : "Balanced day";
}

function MacroSummary({
  consumed,
  target,
  cycleKind,
}: {
  consumed: ReturnType<typeof dayNutrients>;
  target: Targets;
  cycleKind: "high" | "low" | "none";
}) {
  const percent = pct(consumed.calories, target.calories);
  const remaining = target.calories - consumed.calories;
  const over = remaining < 0;
  const cells = [
    { key: "protein" as const, value: consumed.protein },
    { key: "carbs" as const, value: consumed.carbs },
    { key: "fat" as const, value: consumed.fat },
    { key: "fiber" as const, value: consumed.fiber },
  ];

  return (
    <div className="sticky top-[calc(68px+env(safe-area-inset-top))] z-30 -mx-4 mb-5 px-4 pt-1 sm:-mx-6 sm:px-6 lg:top-3 lg:mx-0 lg:px-0 lg:pt-0">
      <Card className="relative overflow-hidden p-3.5 shadow-[0_22px_60px_-32px_rgba(0,0,0,0.95)] sm:p-4">
        <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-violet-400/[0.055] blur-3xl" />
        <div className="relative">
          <div className="flex items-center gap-3.5">
            <Ring value={consumed.calories} target={target.calories} size={64} thickness={6}>
              <div className="text-center">
                <p className="tabular text-[13px] font-semibold leading-none tracking-[-0.03em] text-zinc-100">
                  {Math.min(999, Math.round(percent))}%
                </p>
                <p className="mt-0.5 text-[7px] uppercase tracking-[0.12em] text-zinc-600">used</p>
              </div>
            </Ring>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-zinc-600">
                    Daily energy
                  </p>
                  <span
                    className={cn(
                      "rounded-full border px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.08em]",
                      cycleKind === "high"
                        ? "border-amber-300/15 bg-amber-300/[0.07] text-amber-200/80"
                        : cycleKind === "low"
                          ? "border-sky-300/15 bg-sky-300/[0.06] text-sky-200/75"
                          : "border-white/[0.06] bg-white/[0.025] text-zinc-500",
                    )}
                  >
                    {cycleLabel(cycleKind)}
                  </span>
                </div>
                <p className={cn("tabular text-[10px]", over ? "text-zinc-400" : "text-zinc-500")}>
                  {over
                    ? `${formatNumber(Math.abs(remaining))} kcal above target`
                    : `${formatNumber(remaining)} kcal remaining`}
                </p>
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <p className="tabular text-[25px] font-semibold leading-none tracking-[-0.045em] text-zinc-50">
                  {formatNumber(consumed.calories)}
                </p>
                <p className="tabular text-[11px] text-zinc-600">
                  / {formatNumber(target.calories)} kcal
                </p>
              </div>
              <div className="mt-2">
                <ProgressBar
                  value={consumed.calories}
                  target={target.calories}
                  color={MACRO_META.calories.color}
                  height="h-1"
                />
              </div>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-4 gap-2 border-t border-white/[0.055] pt-3">
            {cells.map((cell) => {
              const meta = MACRO_META[cell.key];
              const targetValue = target[cell.key];
              return (
                <div key={cell.key} className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[0.08em] text-zinc-600">
                      <span className="h-1 w-1 rounded-full" style={{ backgroundColor: meta.color }} />
                      {meta.label}
                    </span>
                    <span className="tabular text-[9px] text-zinc-500">
                      {formatNumber(cell.value)}
                      <span className="text-zinc-700">/{formatNumber(targetValue)}</span>
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar
                      value={cell.value}
                      target={targetValue}
                      color={meta.color}
                      height="h-[3px]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <div className="h-10" />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = max - min || 0.2;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 120;
    const y = 34 - ((value - min) / spread) * 26;
    return [x, y] as const;
  });
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `0,40 ${line} 120,40`;
  return (
    <svg viewBox="0 0 120 40" preserveAspectRatio="none" className="h-10 w-full" aria-hidden="true">
      <defs>
        <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#spark-fill)" />
      <polyline
        points={line}
        fill="none"
        stroke="#b4a3fb"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function WeightCard({ onWeighIn }: { onWeighIn: () => void }) {
  const { state } = useApp();
  const unit = state.profile.unitPreference;
  const trend = latestTrendWeight(state.weighIns);
  const scale = latestScaleWeight(state.weighIns);
  const trends = computeDailyTrends(state.weighIns);
  const projection = goalProjection(state.weighIns, state.profile);
  const firstTrend = trends[0]?.trend;
  const sevenDayStart = trends.find(
    (point) => point.date >= addDaysToKey(todayKey(), -7),
  )?.trend;
  const weeklyRate = actualWeeklyRate(state.weighIns);
  const progress =
    firstTrend != null && trend != null
      ? clamp(
          ((firstTrend - trend) / Math.max(0.1, firstTrend - state.profile.goalWeightKg)) * 100,
          0,
          100,
        )
      : 0;
  const todayWeighIn = state.weighIns.find((weighIn) => weighIn.date === todayKey());

  return (
    <Card className="overflow-hidden p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-300/15 bg-emerald-300/[0.06] text-emerald-300">
            <TrendingDown className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-[12px] font-semibold text-zinc-200">Body trend</h2>
            <p className="text-[9px] text-zinc-600">Smoothed, not noisy</p>
          </div>
        </div>
        <Badge tone="emerald">Trend</Badge>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-1.5">
            <p className="tabular text-[34px] font-semibold leading-none tracking-[-0.055em] text-zinc-50">
              {trend != null ? formatNumber(trend * (unit === "lb" ? 2.20462 : 1), 1) : "—"}
            </p>
            <span className="text-[12px] text-zinc-600">{unit}</span>
          </div>
          <p className="mt-1.5 text-[10px] text-zinc-500">
            {scale != null ? `Scale ${formatKg(scale, unit)}` : "Log your first weigh-in"}
          </p>
        </div>
        <div className="-mb-1 w-[102px] shrink-0">
          <Sparkline values={trends.slice(-14).map((point) => point.trend)} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.055] pt-3">
        <div>
          <p className="text-[9px] uppercase tracking-[0.1em] text-zinc-600">7-day change</p>
          <p className="mt-1 flex items-center gap-1 text-[12px] font-medium text-zinc-300">
            {sevenDayStart != null && trend != null
              ? `${signed(kgToDisplay(trend - sevenDayStart, unit), 2)} ${unit}`
              : "—"}
          </p>
        </div>
        <div>
          <p className="text-[9px] uppercase tracking-[0.1em] text-zinc-600">Actual rate</p>
          <p className="mt-1 text-[12px] font-medium text-zinc-300">
            {weeklyRate ? `${signed(kgToDisplay(weeklyRate, unit), 2)} ${unit}/wk` : "Calibrating"}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[9px] text-zinc-600">
          <span>Goal {formatKg(state.profile.goalWeightKg, unit)}</span>
          {projection ? (
            <span className="text-violet-300/70">
              {projection.weeks < 1
                ? "Goal reached"
                : `~${Math.ceil(projection.weeks)} wk · ${formatDate(projection.etaDate, "MMM d")}`}
            </span>
          ) : null}
        </div>
        <ProgressBar value={progress} target={100} color="#8b7cf6" height="h-1" />
      </div>

      <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={onWeighIn}>
        <Scale className="h-3.5 w-3.5" />
        {todayWeighIn ? "Update today's weigh-in" : "Log today's weigh-in"}
      </Button>
    </Card>
  );
}

function EnergyCard({ targetCalories }: { targetCalories: number }) {
  const { state } = useApp();
  const tdee = estimateCurrentTdee(state);
  const prior = previousTdee(state);
  const balance = targetCalories - tdee;
  const lastCheckIn = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const nextDueIn = lastCheckIn ? Math.max(0, 7 - daysSince(lastCheckIn.date)) : 0;
  const modeLabel =
    state.profile.mode === "coached"
      ? "Coached"
      : state.profile.mode === "collaborative"
        ? "Collaborative"
        : "Manual";

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-300/15 bg-amber-300/[0.06] text-amber-300">
            <Flame className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-[12px] font-semibold text-zinc-200">Energy model</h2>
            <p className="text-[9px] text-zinc-600">From intake + trend</p>
          </div>
        </div>
        <Badge tone="muted">{modeLabel}</Badge>
      </div>

      <div className="mt-4 flex items-baseline gap-1.5">
        <p className="tabular text-[30px] font-semibold leading-none tracking-[-0.05em] text-zinc-50">
          {formatNumber(tdee)}
        </p>
        <span className="text-[11px] text-zinc-600">kcal/day</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-zinc-500">
        <span>Estimated expenditure</span>
        <span className="h-0.5 w-0.5 rounded-full bg-zinc-700" />
        <span className={cn(tdee >= prior ? "text-emerald-300/80" : "text-zinc-400")}>
          {signed(tdee - prior)} kcal vs prior
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.055] pt-3">
        <div className="rounded-lg border border-white/[0.055] bg-white/[0.018] p-2.5">
          <p className="text-[9px] uppercase tracking-[0.1em] text-zinc-600">Target balance</p>
          <p className="mt-1 text-[12px] font-medium text-zinc-300">
            {signed(balance)} kcal
            <span className="ml-1 text-[9px] font-normal text-zinc-600">
              {balance < 0 ? "deficit" : balance > 0 ? "surplus" : "maintenance"}
            </span>
          </p>
        </div>
        <div className="rounded-lg border border-white/[0.055] bg-white/[0.018] p-2.5">
          <p className="text-[9px] uppercase tracking-[0.1em] text-zinc-600">Next check-in</p>
          <p className="mt-1 text-[12px] font-medium text-zinc-300">
            {nextDueIn === 0 ? "Ready now" : `In ${nextDueIn} days`}
          </p>
        </div>
      </div>

      <Link
        href="/nutrition/trends"
        className="mt-3 flex items-center justify-between rounded-lg px-1 py-1 text-[10px] font-medium text-zinc-500 transition hover:text-zinc-200"
      >
        Explore energy dashboard
        <ArrowUpRight className="h-3 w-3" />
      </Link>
    </Card>
  );
}

function QuickActions({
  onQuickAdd,
  onRecipe,
  onSearch,
}: {
  onQuickAdd: () => void;
  onRecipe: () => void;
  onSearch: () => void;
}) {
  const rows = [
    {
      label: "Quick-add macros",
      detail: "Calories + P/C/F in seconds",
      icon: Zap,
      onClick: onQuickAdd,
      accent: "text-amber-300",
    },
    {
      label: "Search food database",
      detail: "Whole foods, servings, grams",
      icon: BookOpen,
      onClick: onSearch,
      accent: "text-emerald-300",
    },
    {
      label: "Build a recipe",
      detail: "Log home cooking by weight",
      icon: ChefHat,
      onClick: onRecipe,
      accent: "text-violet-300",
    },
  ];

  return (
    <Card className="p-3 sm:p-4">
      <p className="px-1 pb-2 text-[9px] font-semibold uppercase tracking-[0.13em] text-zinc-600">
        Fast actions
      </p>
      <div className="space-y-0.5">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <button
              key={row.label}
              type="button"
              onClick={row.onClick}
              className="group flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-white/[0.035]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.065] bg-white/[0.025]">
                <Icon className={cn("h-3.5 w-3.5", row.accent)} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-zinc-300">{row.label}</span>
                <span className="block text-[9px] text-zinc-600">{row.detail}</span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-zinc-700 transition group-hover:translate-x-0.5 group-hover:text-zinc-400" />
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function MealSection({
  meal,
  date,
  onAdd,
  onCopy,
  onQuickAdd,
}: {
  meal: MealSlot;
  date: string;
  onAdd: () => void;
  onCopy: () => void;
  onQuickAdd: () => void;
}) {
  const { state, deleteEntry, toast } = useApp();
  const entries = getMealEntries(state.entries, date, meal);
  const totals = entries.reduce(
    (sum, entry) => {
      sum.calories += entry.nutrients.calories;
      sum.protein += entry.nutrients.protein;
      sum.carbs += entry.nutrients.carbs;
      sum.fat += entry.nutrients.fat;
      return sum;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const visual = MEAL_VISUALS[meal];
  const Icon = visual.icon;
  const hasPrevious = state.entries.some((entry) => entry.meal === meal && entry.date < date);

  function removeEntry(entry: FoodEntry) {
    deleteEntry(entry.id);
    toast("Entry removed", `${entry.name} was removed from ${MEAL_META[meal].label.toLowerCase()}.`);
  }

  return (
    <section className="meal-rail relative pl-11">
      <div
        className={cn(
          "absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-xl border",
          visual.iconClass,
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </div>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <h3 className="text-[13px] font-medium tracking-[-0.01em] text-zinc-200">
              {MEAL_META[meal].label}
            </h3>
            <span className="text-[10px] text-zinc-600">{formatTime(MEAL_META[meal].defaultTime)}</span>
          </div>
          <p className="mt-0.5 text-[10px] tabular text-zinc-600">
            {entries.length
              ? `${entries.length} ${entries.length === 1 ? "item" : "items"} · ${formatNumber(totals.calories)} kcal`
              : "Nothing logged yet"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCopy}
            disabled={!hasPrevious}
            title={hasPrevious ? "Copy the last logged version of this meal" : "No earlier meal to copy"}
            aria-label={`Copy last ${MEAL_META[meal].label.toLowerCase()}`}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[9px] font-medium text-zinc-600 transition hover:bg-white/[0.04] hover:text-zinc-300 disabled:cursor-not-allowed disabled:opacity-25"
          >
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">Last</span>
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex h-7 items-center gap-1 rounded-lg border border-white/[0.075] bg-white/[0.03] px-2.5 text-[10px] font-medium text-zinc-400 transition hover:border-white/[0.14] hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
      </div>

      <div className="mt-2.5 overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.012]">
        {entries.length > 0 ? (
          <div className="divide-y divide-white/[0.05]">
            {entries.map((entry) => {
              const food = entry.foodId
                ? state.foods.find((item) => item.id === entry.foodId)
                : null;
              const emoji = entry.source === "recipe" ? "🥘" : entry.source === "quick" ? "✦" : food?.emoji ?? "•";
              return (
                <div
                  key={entry.id}
                  className="group flex items-center gap-3 px-3 py-2.5 transition hover:bg-white/[0.022]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.055] bg-[#1a1e26] text-sm">
                    {emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-[12px] font-medium text-zinc-300">{entry.name}</p>
                      {entry.source === "quick" ? (
                        <span className="shrink-0 rounded border border-amber-300/15 bg-amber-300/[0.06] px-1 py-0.5 text-[7px] font-semibold uppercase tracking-wider text-amber-200/70">
                          Quick
                        </span>
                      ) : entry.source === "recipe" ? (
                        <span className="shrink-0 rounded border border-violet-300/15 bg-violet-300/[0.06] px-1 py-0.5 text-[7px] font-semibold uppercase tracking-wider text-violet-200/70">
                          Recipe
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[9px] tabular text-zinc-600">
                      <span>{entryAmountLabel(entry)}</span>
                      <span className="h-0.5 w-0.5 rounded-full bg-zinc-700" />
                      <span className="text-emerald-300/55">{Math.round(entry.nutrients.protein)}P</span>
                      <span className="text-amber-300/55">{Math.round(entry.nutrients.carbs)}C</span>
                      <span className="text-indigo-300/55">{Math.round(entry.nutrients.fat)}F</span>
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-[12px] font-medium text-zinc-300">
                      {formatNumber(entry.nutrients.calories)}
                    </p>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-700">kcal</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeEntry(entry)}
                    className="ml-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-700 opacity-60 transition hover:bg-white/[0.05] hover:text-zinc-400 group-hover:opacity-100"
                    aria-label={`Remove ${entry.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-4 py-5 text-center">
            <p className="text-[11px] text-zinc-600">
              {meal === "dinner" && isToday(date)
                ? "Dinner still has room. Add a protein and a carb."
                : `No ${MEAL_META[meal].label.toLowerCase()} logged${isToday(date) ? " yet" : ""}.`}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={onAdd}
                className="text-[10px] font-medium text-violet-300 transition hover:text-violet-200"
              >
                Search foods
              </button>
              <span className="h-3 w-px bg-white/10" />
              <button
                type="button"
                onClick={onQuickAdd}
                className="text-[10px] font-medium text-zinc-500 transition hover:text-zinc-300"
              >
                Quick add
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export function TodayPage() {
  const { state, selectedDate, setSelectedDate, copyMeal, copyDay, toast, lastDeletedEntry, undoDeleteEntry, clearLastDeletedEntry } = useApp();
  const [foodOpen, setFoodOpen] = useState(false);
  const [foodMeal, setFoodMeal] = useState<MealSlot>(preferredMeal());
  const [quickOpen, setQuickOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [weighOpen, setWeighOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [recipeRefresh, setRecipeRefresh] = useState(0);
  const unit = state.profile.unitPreference;

  const targetInfo = getDayTargetInfo(state.targets, state.profile, selectedDate);
  const dailyTargets = targetInfo.targets;
  const consumed = dayNutrients(state.entries, selectedDate);
  const entries = getEntriesForDate(state.entries, selectedDate);
  const previousDate = addDaysToKey(selectedDate, -1);
  const previousEntries = getEntriesForDate(state.entries, previousDate);
  const latestCheckIn = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  const checkInDue = !latestCheckIn || daysSince(latestCheckIn.date) >= 7;
  const today = todayKey();
  const streak = useMemo(() => {
    let count = 0;
    let cursor = today;
    const dates = new Set(state.entries.map((entry) => entry.date));
    while (count < 365 && dates.has(cursor)) {
      count += 1;
      cursor = addDaysToKey(cursor, -1);
    }
    return count;
  }, [state.entries, today]);
  const trend = latestTrendWeight(state.weighIns);
  const weeklyRate = actualWeeklyRate(state.weighIns);
  const todayWeighIn = state.weighIns.find((weighIn) => weighIn.date === today);
  const projection = goalProjection(state.weighIns, state.profile);
  const checkInModeLabel =
    state.profile.mode === "coached"
      ? "Coached plan"
      : state.profile.mode === "collaborative"
        ? "Collaborative plan"
        : "Manual plan";

  function openFood(meal: MealSlot) {
    setFoodMeal(meal);
    setFoodOpen(true);
  }

  function copyLastMeal(meal: MealSlot) {
    const dates = [
      ...new Set(
        state.entries
          .filter((entry) => entry.meal === meal && entry.date < selectedDate)
          .map((entry) => entry.date),
      ),
    ].sort();
    const source = dates.at(-1);
    if (!source) {
      toast("Nothing to copy", "Log this meal once and it will be ready to duplicate.");
      return;
    }
    const count = copyMeal(source, meal, selectedDate);
    if (count > 0) {
      toast(
        `${MEAL_META[meal].label} copied`,
        `${count} ${count === 1 ? "item" : "items"} from ${humanDate(source)}.`,
      );
    }
  }

  function copyYesterday() {
    if (previousEntries.length === 0) return;
    const count = copyDay(previousDate, selectedDate);
    if (count > 0) {
      toast(
        "Full day copied",
        `${count} entries from ${humanDate(previousDate)} added to ${humanDate(selectedDate)}.`,
      );
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/80 shadow-[0_0_8px_rgba(110,231,183,0.45)]" />
            {isToday(selectedDate) ? "Today" : "History"} · {formatDate(selectedDate, "EEEE, MMM d")}
            {streak > 1 ? (
              <>
                <span className="h-3 w-px bg-white/10" />
                <span className="flex items-center gap-1 text-amber-200/60">
                  <Flame className="h-3 w-3" />
                  {streak}-day streak
                </span>
              </>
            ) : null}
          </>
        }
        title={isToday(selectedDate) ? `${greeting()}, ${state.profile.name}.` : formatLongDate(selectedDate)}
        description={
          isToday(selectedDate)
            ? "A calm view of today's inputs — with the trend doing the judging."
            : `Reviewing your log from ${formatDate(selectedDate, "MMMM d")}. Everything is editable.`
        }
        actions={
          <>
            <Button
              size="md"
              variant="secondary"
              onClick={() => setWeighOpen(true)}
              className="hidden sm:inline-flex"
            >
              <Scale className="h-4 w-4" />
              {todayWeighIn ? "Update weight" : "Weigh-in"}
            </Button>
            <Button size="md" onClick={() => openFood(preferredMeal())}>
              <Plus className="h-4 w-4" />
              Log food
            </Button>
          </>
        }
      />

      {checkInDue ? (
        <button
          type="button"
          onClick={() => setCheckInOpen(true)}
          className="group relative mb-5 flex w-full items-center gap-3.5 overflow-hidden rounded-2xl border border-violet-400/15 bg-gradient-to-r from-violet-500/[0.105] via-[#171822] to-[#14171c] p-3.5 text-left transition hover:border-violet-400/25 sm:p-4"
        >
          <div className="pointer-events-none absolute right-16 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-violet-500/15 blur-3xl" />
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-400/10 text-violet-200">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-[12px] font-medium text-zinc-100">Weekly check-in is ready</span>
              <Badge tone="amber">7 days</Badge>
            </span>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-zinc-500">
              {formatNumber(consumed.calories)} kcal today · trend {trend ? formatKg(trend, unit) : "—"} ·{" "}
              {weeklyRate ? `${signed(kgToDisplay(weeklyRate, unit), 2)} ${unit}/wk` : "building signal"}
            </span>
          </span>
          <span className="relative flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-violet-200/80">
            <span className="hidden sm:inline">Review week</span>
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </span>
        </button>
      ) : null}

      <DateStrip />
      <MacroSummary consumed={consumed} target={dailyTargets} cycleKind={targetInfo.cycleKind} />

      {lastDeletedEntry ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] px-3 py-2.5">
          <p className="text-[11px] text-amber-100/85">Entry deleted: {lastDeletedEntry.name}</p>
          <div className="flex gap-2">
            <button type="button" onClick={undoDeleteEntry} className="btn-secondary h-8 text-[10px]">Undo</button>
            <button type="button" onClick={clearLastDeletedEntry} className="btn-ghost h-8 text-[10px]">Dismiss</button>
          </div>
        </div>
      ) : null}
      <SmartMealImprover />
      <MacroRemaining />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[12px] font-semibold text-zinc-200">Daily timeline</h2>
              <span className="rounded-full border border-white/[0.06] bg-white/[0.025] px-1.5 py-0.5 text-[8px] tabular text-zinc-600">
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
              </span>
            </div>
            <button
              type="button"
              onClick={copyYesterday}
              disabled={previousEntries.length === 0}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 text-[10px] font-medium text-zinc-400 transition hover:border-white/[0.12] hover:bg-white/[0.05] hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Copy className="h-3 w-3" />
              Copy yesterday
            </button>
          </div>

          <div className="space-y-6 pb-2">
            {(["breakfast", "lunch", "dinner", "snacks"] as MealSlot[]).map((meal) => (
              <MealSection
                key={meal}
                meal={meal}
                date={selectedDate}
                onAdd={() => openFood(meal)}
                onCopy={() => copyLastMeal(meal)}
                onQuickAdd={() => setQuickOpen(true)}
              />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-white/[0.07] bg-white/[0.012] px-3.5 py-2.5">
            <p className="text-[10px] leading-relaxed text-zinc-600">
              Eating out? Skip the database and log the numbers directly.
            </p>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-zinc-400 transition hover:text-zinc-100"
            >
              <Zap className="h-3 w-3 text-amber-300/80" />
              Quick add
            </button>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 lg:hidden">
            <Button variant="secondary" size="sm" onClick={() => setQuickOpen(true)}>
              <Zap className="h-3.5 w-3.5" />
              Quick
            </Button>
            <Button variant="secondary" size="sm" onClick={() => openFood(preferredMeal())}>
              <BookOpen className="h-3.5 w-3.5" />
              Food
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setRecipeOpen(true)}>
              <ChefHat className="h-3.5 w-3.5" />
              Recipe
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
              {checkInModeLabel}
            </p>
            <Link href="/nutrition/coach" className="flex items-center gap-1 text-[9px] text-zinc-600 hover:text-zinc-300">
              Settings
              <ArrowUpRight className="h-2.5 w-2.5" />
            </Link>
          </div>

          <WeightCard onWeighIn={() => setWeighOpen(true)} />
          <EnergyCard targetCalories={dailyTargets.calories} />

          {projection ? (
            <Card className="p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-300/15 bg-violet-300/[0.06] text-violet-300">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div>
                  <p className="text-[11px] font-medium text-zinc-200">Goal projection</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                    At your current plan, you&apos;ll reach{" "}
                    <span className="text-zinc-300">{formatKg(state.profile.goalWeightKg, unit)}</span> around{" "}
                    <span className="text-violet-200/90">{formatDate(projection.etaDate, "MMM d, yyyy")}</span>.
                  </p>
                </div>
              </div>
            </Card>
          ) : null}

          <div className="hidden lg:block">
            <QuickActions
              onQuickAdd={() => setQuickOpen(true)}
              onSearch={() => openFood(preferredMeal())}
              onRecipe={() => {
                setRecipeRefresh((value) => value + 1);
                setRecipeOpen(true);
              }}
            />
          </div>

          <div className="rounded-xl px-1 py-1 text-[9px] leading-relaxed text-zinc-700">
            Targets are adherence-neutral. Going over or under is information, not failure.
            Estimates use your trend, not a single day.
          </div>
        </aside>
      </div>

      <button
        type="button"
        onClick={() => openFood(preferredMeal())}
        className="fixed bottom-[calc(82px+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex h-12 items-center gap-2 rounded-full bg-violet-400 px-4 text-[12px] font-semibold text-[#121118] shadow-[0_12px_40px_-8px_rgba(167,139,250,0.65)] transition active:scale-95 lg:hidden"
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        Log food
      </button>

      <LogFoodSheet
        open={foodOpen}
        onClose={() => setFoodOpen(false)}
        defaultMeal={foodMeal}
        onQuickAdd={() => {
          setFoodOpen(false);
          setQuickOpen(true);
        }}
      />
      <QuickAddSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        defaultMeal={foodMeal}
      />
      <RecipeBuilderSheet
        key={recipeRefresh}
        open={recipeOpen}
        onClose={() => setRecipeOpen(false)}
      />
      <WeighInSheet
        open={weighOpen}
        onClose={() => setWeighOpen(false)}
        date={today}
      />
      <CheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
}
