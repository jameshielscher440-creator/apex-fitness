"use client";

import { useMemo } from "react";
import { Flame, Plus, Target, Utensils } from "lucide-react";
import { useApp } from "./app-provider";
import { dayNutrients, getDayTargetInfo } from "@/lib/nutrition/nutrition";
import { formatNumber } from "@/lib/nutrition/format";

export function MacroRemaining() {
  const { state, selectedDate } = useApp();
  if (!state) return null;

  const consumed = dayNutrients(state.entries, selectedDate);
  const target = getDayTargetInfo(state.targets, state.profile, selectedDate).targets;
  const remaining = {
    calories: Math.max(0, target.calories - consumed.calories),
    protein: Math.max(0, target.protein - consumed.protein),
    carbs: Math.max(0, target.carbs - consumed.carbs),
    fat: Math.max(0, target.fat - consumed.fat),
    fiber: Math.max(0, target.fiber - consumed.fiber),
  };

  const suggestions: string[] = [];
  if (remaining.protein >= 20) suggestions.push("Add 1 scoop whey (25g P) or 150g chicken breast.");
  if (remaining.fiber >= 5) suggestions.push("Add broccoli (150g) or 1 cup berries for fiber.");
  if (remaining.calories >= 200 && remaining.protein < 10) suggestions.push("Add rice/oats/potato for carbs or avocado/nuts for fats.");
  if (suggestions.length === 0) suggestions.push("Targets are close—log a small snack if hungry.");

  return (
    <section className="card mt-4 p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-400/20 bg-emerald-400/[0.07] text-emerald-300"><Target className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">Macro hit-remaining</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">What’s left today</h3>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { label: "Calories", value: remaining.calories, unit: "kcal", icon: Flame },
          { label: "Protein", value: remaining.protein, unit: "g", icon: Utensils },
          { label: "Carbs", value: remaining.carbs, unit: "g", icon: Plus },
          { label: "Fat", value: remaining.fat, unit: "g", icon: Plus },
          { label: "Fiber", value: remaining.fiber, unit: "g", icon: Plus },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-lg border border-white/[0.055] bg-white/[0.015] p-2.5">
              <div className="flex items-center gap-1.5">
                <Icon className="h-3 w-3 text-faint" />
                <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{item.label}</p>
              </div>
              <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-ink">{formatNumber(item.value)}</p>
              <p className="text-[8px] text-faint">{item.unit}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-3 space-y-1">
        {suggestions.map((s, i) => (
          <p key={i} className="text-[10.5px] leading-relaxed text-muted"><span className="font-semibold text-ink">Tip:</span> {s}</p>
        ))}
      </div>
    </section>
  );
}
