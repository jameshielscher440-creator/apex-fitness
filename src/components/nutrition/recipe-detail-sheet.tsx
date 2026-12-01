"use client";

import { useMemo } from "react";
import { BookOpen, ChefHat, Clock, Edit3, ListChecks, Utensils } from "lucide-react";
import { useApp } from "./app-provider";
import { Modal, Button } from "./ui";
import { recipeTotals } from "@/lib/nutrition/nutrition";
import { scaleNutrients } from "@/lib/nutrition/nutrition";
import { formatNumber } from "@/lib/nutrition/format";
import type { Food, Recipe } from "@/lib/nutrition/types";

function ingredientNutrients(recipe: Recipe, foodById: Map<string, Food>) {
  return recipe.ingredients.map((ing) => {
    const food = foodById.get(ing.foodId);
    const nutrients = food ? scaleNutrients(food.nutrientsPer100g, ing.grams) : null;
    return { ing, food, nutrients };
  });
}

export function RecipeDetailSheet({
  recipe,
  open,
  onClose,
  onLog,
  onEdit,
}: {
  recipe: Recipe | null;
  open: boolean;
  onClose: () => void;
  onLog: () => void;
  onEdit?: (recipe: Recipe) => void;
}) {
  const { state } = useApp();
  const foodById = useMemo(
    () => new Map(state.foods.map((food) => [food.id, food])),
    [state.foods],
  );
  const totals = recipe ? recipeTotals(recipe, state.foods) : null;
  const ingredientRows = recipe ? ingredientNutrients(recipe, foodById) : [];
  const steps = recipe?.steps?.filter((s) => s.trim().length > 0) ?? [];

  const perServing = recipe?.servings && recipe.servings > 0 && totals
    ? {
        calories: totals.calories / recipe.servings,
        protein: totals.protein / recipe.servings,
        carbs: totals.carbs / recipe.servings,
        fat: totals.fat / recipe.servings,
        fiber: totals.fiber / recipe.servings,
      }
    : null;

  return (
    <Modal open={open} onClose={onClose} title={recipe?.name ?? "Recipe"} subtitle={recipe?.description || "Saved recipe"} size="lg">
      {recipe ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-[10px] text-zinc-500">
            {recipe.prepMinutes ? <span className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1">Prep {recipe.prepMinutes} min</span> : null}
            {recipe.cookMinutes ? <span className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1">Cook {recipe.cookMinutes} min</span> : null}
            {recipe.servings ? <span className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1">{recipe.servings} servings</span> : null}
            <span className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2 py-1">{formatNumber(recipe.cookedWeightG)} g cooked yield</span>
          </div>

          {totals ? (
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "kcal", value: totals.calories, color: "#fbbf24" },
                { label: "P", value: totals.protein, color: "#34d399" },
                { label: "C", value: totals.carbs, color: "#fbbf24" },
                { label: "F", value: totals.fat, color: "#818cf8" },
              ].map((cell) => (
                <div key={cell.label} className="rounded-lg border border-white/[0.05] bg-white/[0.018] px-2 py-1.5">
                  <span className="flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[0.08em] text-zinc-600">
                    <span className="h-1 w-1 rounded-full" style={{ backgroundColor: cell.color }} />
                    {cell.label}
                  </span>
                  <p className="tabular mt-0.5 text-[11px] text-zinc-300">{formatNumber(cell.value)}</p>
                </div>
              ))}
            </div>
          ) : null}

          {perServing ? (
            <p className="text-[10px] text-zinc-500">
              Per serving: {formatNumber(perServing.calories)} kcal · P {formatNumber(perServing.protein)} · C {formatNumber(perServing.carbs)} · F {formatNumber(perServing.fat)} · fiber {formatNumber(perServing.fiber)}
            </p>
          ) : null}

          {recipe.cookware ? <p className="text-[10px] text-zinc-500"><span className="font-medium text-zinc-400">Cookware:</span> {recipe.cookware}</p> : null}
          {recipe.mealPrep ? <p className="text-[10px] text-zinc-500"><span className="font-medium text-zinc-400">Meal prep:</span> {recipe.mealPrep}</p> : null}
          {recipe.tags?.length ? <p className="text-[10px] text-zinc-500"><span className="font-medium text-zinc-400">Tags:</span> {recipe.tags.join(", ")}</p> : null}

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.09em] text-zinc-500">
              <BookOpen className="h-3.5 w-3.5" /> Ingredients
            </p>
            {ingredientRows.length ? (
              <ul className="space-y-1.5">
                {ingredientRows.map(({ ing, food, nutrients }) => (
                  <li key={`${ing.foodId}-${ing.grams}`} className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-white/[0.018] px-2.5 py-2">
                    <span className="min-w-0 text-[11px] text-zinc-300">
                      {food?.name ?? ing.foodId} · {formatNumber(ing.grams)} g
                    </span>
                    {nutrients ? (
                      <span className="ml-3 shrink-0 text-[9px] tabular text-zinc-600">
                        {formatNumber(nutrients.calories)} kcal · P {formatNumber(nutrients.protein)} · C {formatNumber(nutrients.carbs)} · F {formatNumber(nutrients.fat)}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[11px] text-zinc-600">No ingredients saved.</p>
            )}
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.09em] text-zinc-500">
              <ListChecks className="h-3.5 w-3.5" /> Steps
            </p>
            {steps.length ? (
              <ol className="space-y-2">
                {steps.map((step, index) => (
                  <li key={index} className="flex gap-2 rounded-lg border border-white/[0.05] bg-white/[0.018] px-2.5 py-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-violet-300/20 bg-violet-300/[0.07] text-[9px] font-semibold text-violet-200">
                      {index + 1}
                    </span>
                    <span className="text-[11px] leading-relaxed text-zinc-300">{step}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[11px] text-zinc-600">No steps saved yet. Edit the recipe to add cooking instructions.</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onLog}>
              <Utensils className="h-3 w-3" />
              Log by the gram
            </Button>
            {onEdit ? (
              <Button variant="secondary" size="sm" onClick={() => onEdit(recipe)}>
                <Edit3 className="h-3 w-3" />
                Edit recipe
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
