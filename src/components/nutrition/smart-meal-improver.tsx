"use client";

import { useMemo } from "react";
import { Flame, Info, Sparkles, Utensils } from "lucide-react";
import { useApp } from "./app-provider";
import { dayNutrients, getDayTargetInfo, MEAL_META, MICRO_META } from "@/lib/nutrition/nutrition";
import type { MealSlot, MicroKey } from "@/lib/nutrition/types";
import { formatNumber } from "@/lib/nutrition/format";

const MEAL_ORDER: MealSlot[] = ["breakfast", "lunch", "dinner", "snacks"];

export function SmartMealImprover() {
  const { state, selectedDate } = useApp();

  const analysis = useMemo(() => {
    if (!state) return null;
    const consumed = dayNutrients(state.entries, selectedDate);
    const target = getDayTargetInfo(state.targets, state.profile, selectedDate).targets;

    const proteinByMeal: Record<MealSlot, number> = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };
    for (const e of state.entries.filter((x) => x.date === selectedDate)) {
      proteinByMeal[e.meal] += e.nutrients.protein;
    }

    const suggestions: Array<{ title: string; detail: string; kind: string }> = [];

    // Calorie gap (adherence-neutral)
    const calGap = target.calories - consumed.calories;
    if (calGap > 150) suggestions.push({ title: "Add energy if hungry", detail: `${formatNumber(calGap)} kcal under target — add a balanced snack or larger portions if desired.`, kind: "energy" });
    else if (calGap < -150) suggestions.push({ title: "Room for adjustment", detail: `${formatNumber(Math.abs(calGap))} kcal over target — nothing to fix; consider slightly smaller portions next meal.`, kind: "energy" });

    // Protein total + distribution
    const proteinGap = target.protein - consumed.protein;
    if (proteinGap > 10) suggestions.push({ title: "Boost protein", detail: `${formatNumber(proteinGap)} g under target. Add Greek yogurt, eggs, whey, chicken, tuna, or tofu.`, kind: "protein" });
    const totalProtein = consumed.protein || 1;
    const maxMealProtein = Math.max(...MEAL_ORDER.map((m) => proteinByMeal[m]));
    const usedMeals = MEAL_ORDER.filter((m) => proteinByMeal[m] > 5);
    if (maxMealProtein / totalProtein > 0.55 && usedMeals.length >= 2) {
      suggestions.push({ title: "Spread protein", detail: `One meal has ~${formatNumber(maxMealProtein)} g. Distribute ~${Math.round(target.protein / 4)} g across ${usedMeals.length} meals.`, kind: "distribution" });
    } else if (usedMeals.length === 1 && consumed.protein > 20) {
      suggestions.push({ title: "Spread protein", detail: `All protein in ${MEAL_META[usedMeals[0]].label.toLowerCase()}. Spread ~${Math.round(target.protein / 4)} g/meal.`, kind: "distribution" });
    }

    // Fiber + micros
    const fiberGap = target.fiber - consumed.fiber;
    if (fiberGap > 3) suggestions.push({ title: "Add fiber", detail: `${formatNumber(fiberGap)} g under target. Broccoli, berries, lentils, chia, avocado.`, kind: "fiber" });

    const microAddOns: Record<MicroKey, string> = {
      fiber: "add oats, lentils, broccoli",
      sodium: "choose lower-sodium sauces; add electrolytes if training",
      potassium: "add potato, banana, spinach, yogurt",
      iron: "add lentils, spinach, red meat; pair with vitamin C",
      calcium: "add yogurt, milk, tofu, fortified foods",
      vitaminD: "add fortified dairy/orange juice; sunlight + supplement if prescribed",
    } as Record<MicroKey, string>;

    for (const meta of MICRO_META) {
      const key = meta.key;
      const value = consumed[key] ?? 0;
      const targetVal = (target as unknown as Record<string, number>)[key] ?? 0;
      if (key === "sodium") continue; // never push sodium up
      if (targetVal > 0 && value / targetVal < 0.7) {
        suggestions.push({ title: `Boost ${meta.label}`, detail: `${formatNumber(value)} / ${formatNumber(targetVal)} ${meta.unit}; ${microAddOns[key] ?? ""}.`, kind: "micro" });
      }
    }

    if (suggestions.length === 0) suggestions.push({ title: "Looks balanced", detail: "Protein, fiber, and micros on track. Adherence-neutral.", kind: "ok" });

    return { suggestions, proteinByMeal, target, consumed };
  }, [state, selectedDate]);

  if (!state || !analysis) return null;

  return (
    <section className="card mt-4 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-violet-400/20 bg-violet-400/[0.07] text-violet-200"><Sparkles className="h-4 w-4" /></span>
          <div>
            <p className="eyebrow">Smart meal & macro improver</p>
            <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Practical, adherence-neutral</h3>
          </div>
        </div>
        <span className="chip border-white/[0.07] bg-white/[0.02] text-faint"><Info className="h-3 w-3" />Not a prescription</span>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {MEAL_ORDER.map((m) => (
          <span key={m} className="rounded-lg border border-white/[0.055] bg-white/[0.015] px-2 py-1 font-mono text-[9px] text-muted">
            {MEAL_META[m].label}: {formatNumber(analysis.proteinByMeal[m])}P
          </span>
        ))}
      </div>

      <div className="space-y-1.5">
        {analysis.suggestions.map((s, i) => (
          <div key={`${s.title}-${i}`} className="flex items-start gap-2 rounded-lg border border-white/[0.045] bg-white/[0.01] px-2.5 py-2">
            {s.kind === "protein" ? <Utensils className="mt-0.5 h-3 w-3 shrink-0 text-emerald-300/70" /> : s.kind === "energy" ? <Flame className="mt-0.5 h-3 w-3 shrink-0 text-amber-300/70" /> : <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-violet-300/70" />}
            <p className="text-[10.5px] leading-relaxed text-muted"><span className="font-semibold text-ink">{s.title}:</span> {s.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
