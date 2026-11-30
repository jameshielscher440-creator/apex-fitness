"use client";

import { useMemo } from "react";
import { Flame, Scale, Sparkles, Utensils } from "lucide-react";
import { useApp } from "@/components/nutrition/app-provider";
import {
  actualWeeklyRate,
  computeDailyTrends,
  dayNutrients,
  estimateCurrentTdee,
  getDayTargetInfo,
  goalProjection,
} from "@/lib/nutrition/nutrition";
import { kgToDisplay } from "@/lib/nutrition/format";
import { formatDate, getLastNDates, todayKey, yesterdayKey } from "@/lib/nutrition/dates";

function pct(value: number, target: number) {
  if (!target) return 0;
  return Math.round((value / target) * 100);
}

export function NutritionReadiness() {
  const { state } = useApp();

  const stats = useMemo(() => {
    if (!state) return null;
    const dates = getLastNDates(7, yesterdayKey());
    let calSum = 0;
    let calTargetSum = 0;
    let proteinSum = 0;
    let proteinTargetSum = 0;
    let loggedDays = 0;

    for (const date of dates) {
      const entries = state.entries.filter((e) => e.date === date);
      if (entries.length === 0) continue;
      loggedDays += 1;
      const nutrients = dayNutrients(state.entries, date);
      const target = getDayTargetInfo(state.targets, state.profile, date).targets;
      calSum += nutrients.calories;
      calTargetSum += target.calories;
      proteinSum += nutrients.protein;
      proteinTargetSum += target.protein;
    }

    const trends = computeDailyTrends(state.weighIns);
    const latestTrend = trends.at(-1)?.trend ?? null;
    const unit = state.profile.unitPreference;
    const weeklyRate = actualWeeklyRate(state.weighIns);
    const projection = goalProjection(state.weighIns, state.profile);
    const tdee = estimateCurrentTdee(state);
    const lastCheckIn = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).at(-1) ?? null;
    const checkInDue = !lastCheckIn || datesBetween(lastCheckIn.date, todayKey()) >= 7;

    return {
      loggedDays,
      caloriePct: pct(calSum, calTargetSum),
      proteinPct: pct(proteinSum, proteinTargetSum),
      avgCalories: loggedDays ? Math.round(calSum / loggedDays) : 0,
      avgProtein: loggedDays ? Math.round(proteinSum / loggedDays) : 0,
      latestTrend,
      unit,
      weeklyRateDisplay: kgToDisplay(weeklyRate, unit),
      tdee,
      projection,
      checkInDue,
      targets: state.targets,
      profile: state.profile,
    };
  }, [state]);

  if (!state || !stats) {
    return (
      <section className="card p-5">
        <p className="text-sm text-muted">Loading nutrition readiness…</p>
      </section>
    );
  }

  const cards = [
    {
      label: "Calorie adherence",
      value: `${stats.caloriePct}%`,
      detail: `${stats.avgCalories} kcal/day vs target · ${stats.loggedDays}/7 days logged`,
      icon: Flame,
      accent: "text-amber-300",
    },
    {
      label: "Protein adherence",
      value: `${stats.proteinPct}%`,
      detail: `${stats.avgProtein} g/day vs target`,
      icon: Utensils,
      accent: "text-emerald-300",
    },
    {
      label: "Trend weight rate",
      value: `${stats.weeklyRateDisplay >= 0 ? "+" : ""}${stats.weeklyRateDisplay.toFixed(2)} ${stats.unit}/wk`,
      detail: stats.latestTrend != null ? `Trend ${kgToDisplay(stats.latestTrend, stats.unit).toFixed(1)} ${stats.unit}` : "Building signal",
      icon: Scale,
      accent: "text-violet-300",
    },
    {
      label: "Est. expenditure",
      value: `${stats.tdee} kcal`,
      detail: `Target ${stats.targets.calories} kcal/day`,
      icon: Sparkles,
      accent: "text-sky-300",
    },
  ];

  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Nutrition readiness</p>
          <h3 className="mt-1 text-[13px] font-semibold text-ink">This week</h3>
        </div>
        {stats.checkInDue ? (
          <a href="/nutrition/coach" className="chip border-violet-400/20 bg-violet-400/[0.07] text-violet-200">Check-in ready</a>
        ) : (
          <span className="chip border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300">On track</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-xl border border-white/[0.055] bg-white/[0.018] p-3.5">
              <div className="flex items-center gap-2">
                <Icon className={`h-3.5 w-3.5 ${card.accent}`} />
                <p className="font-mono text-[9px] uppercase tracking-wider text-faint">{card.label}</p>
              </div>
              <p className="stat-value mt-2 text-[22px]">{card.value}</p>
              <p className="mt-1 text-[10px] leading-relaxed text-faint">{card.detail}</p>
            </div>
          );
        })}
      </div>

      {stats.projection ? (
        <p className="mt-4 border-t border-white/[0.055] pt-3 text-[10px] text-faint">
          Goal {kgToDisplay(stats.profile.goalWeightKg, stats.unit).toFixed(1)} {stats.unit} ·{" "}
          {formatDate(stats.projection.etaDate, "MMM d, yyyy")} · ~{Math.ceil(stats.projection.weeks)} weeks
        </p>
      ) : null}

      {/* Adherence-neutral note */}
      <p className="mt-3 text-[10px] text-faint">
        Targets inform; they never penalise. No red, no "compensate" prompts.
      </p>
    </section>
  );
}

function datesBetween(a: string, b: string) {
  const start = new Date(`${a}T12:00:00`).getTime();
  const end = new Date(`${b}T12:00:00`).getTime();
  return Math.round((end - start) / 86400000);
}
