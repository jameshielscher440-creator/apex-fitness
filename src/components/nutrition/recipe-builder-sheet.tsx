"use client";

import { useEffect, useMemo, useState } from "react";
import { ChefHat, Plus, Trash2 } from "lucide-react";
import { useApp } from "./app-provider";
import { Button, Field, Modal, cn } from "./ui";
import { scaleNutrients, sumNutrients } from "@/lib/nutrition/nutrition";
import { formatNumber, round, uid } from "@/lib/nutrition/format";
import { todayKey } from "@/lib/nutrition/dates";
import type { Recipe } from "@/lib/nutrition/types";

interface IngredientRow {
  key: string;
  foodId: string;
  grams: string;
}

function newRow(foodId: string): IngredientRow {
  return { key: uid("row"), foodId, grams: "100" };
}

export function RecipeBuilderSheet({
  open,
  onClose,
  initialRecipe = null,
}: {
  open: boolean;
  onClose: () => void;
  initialRecipe?: Recipe | null;
}) {
  const { state, saveRecipe, toast } = useApp();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [cookedWeight, setCookedWeight] = useState("");
  const [prepMinutes, setPrepMinutes] = useState("");
  const [cookMinutes, setCookMinutes] = useState("");
  const [servings, setServings] = useState("");
  const [cookware, setCookware] = useState("");
  const [steps, setSteps] = useState<string[]>([""]);
  const [rows, setRows] = useState<IngredientRow[]>([]);

  useEffect(() => {
    if (!open) return;
    if (initialRecipe) {
      setName(initialRecipe.name);
      setDescription(initialRecipe.description);
      setCookedWeight(String(initialRecipe.cookedWeightG));
      setPrepMinutes(initialRecipe.prepMinutes ? String(initialRecipe.prepMinutes) : "");
      setCookMinutes(initialRecipe.cookMinutes ? String(initialRecipe.cookMinutes) : "");
      setServings(initialRecipe.servings ? String(initialRecipe.servings) : "");
      setCookware(initialRecipe.cookware ?? "");
      setSteps(initialRecipe.steps?.length ? initialRecipe.steps : [""]);
      setRows(initialRecipe.ingredients.map((ing) => ({ key: uid("row"), foodId: ing.foodId, grams: String(ing.grams) })));
    } else {
      setName("");
      setDescription("");
      setCookedWeight("");
      setPrepMinutes("");
      setCookMinutes("");
      setServings("");
      setCookware("");
      setSteps([""]);
      setRows([newRow(state.foods[0]?.id ?? "")]);
    }
  }, [open, initialRecipe, state.foods]);

  const groupedFoods = useMemo(() => {
    const groups = new Map<string, typeof state.foods>();
    for (const food of state.foods) {
      groups.set(food.category, [...(groups.get(food.category) ?? []), food]);
    }
    return [...groups.entries()];
  }, [state.foods]);

  const totals = useMemo(
    () =>
      sumNutrients(
        rows.map((row) => {
          const food = state.foods.find((candidate) => candidate.id === row.foodId);
          return food ? scaleNutrients(food.nutrientsPer100g, Number(row.grams) || 0) : scaleNutrients(state.foods[0]?.nutrientsPer100g ?? {
            calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0, potassium: 0, iron: 0, calcium: 0, vitaminD: 0,
          }, 0);
        }),
      ),
    [rows, state.foods],
  );

  const rawWeight = rows.reduce((sum, row) => sum + (Number(row.grams) || 0), 0);
  const cookedWeightNumber = Number(cookedWeight) || 0;
  const valid =
    name.trim().length > 1 &&
    cookedWeightNumber > 0 &&
    rows.length > 0 &&
    rows.every((row) => row.foodId && Number(row.grams) > 0);

  const per100g = cookedWeightNumber > 0 ? {
    calories: (totals.calories / cookedWeightNumber) * 100,
    protein: (totals.protein / cookedWeightNumber) * 100,
    carbs: (totals.carbs / cookedWeightNumber) * 100,
    fat: (totals.fat / cookedWeightNumber) * 100,
  } : null;

  function updateRow(key: string, patch: Partial<IngredientRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key));
  }

  function submit() {
    if (!valid) return;
    const recipe: Recipe = {
      id: initialRecipe?.id ?? uid("recipe"),
      name: name.trim(),
      description: description.trim(),
      ingredients: rows.map((row) => ({ foodId: row.foodId, grams: Number(row.grams) })),
      cookedWeightG: round(cookedWeightNumber, 1),
      createdAt: initialRecipe?.createdAt ?? todayKey(),
      prepMinutes: Number(prepMinutes) || undefined,
      cookMinutes: Number(cookMinutes) || undefined,
      servings: Number(servings) || undefined,
      cookware: cookware.trim() || undefined,
      steps: steps.map((s) => s.trim()).filter(Boolean),
    };
    saveRecipe(recipe);
    toast("Recipe saved", `${recipe.name} is ready to log by the gram.`);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Build a recipe"
      subtitle="Combine ingredients and enter the final cooked weight. Log any portion later."
      size="lg"
      footer={
        <div className="flex items-center gap-3">
          <div className="hidden text-[11px] leading-relaxed text-zinc-600 sm:block">
            {per100g ? (
              <span>
                <span className="font-medium text-zinc-400">{formatNumber(per100g.calories)} kcal</span> per 100 g
                cooked
              </span>
            ) : (
              "Cooked weight unlocks portion logging"
            )}
          </div>
          <Button className="ml-auto w-full sm:w-auto" size="lg" onClick={submit} disabled={!valid}>
            <ChefHat className="h-4 w-4" />
            Save recipe
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Recipe name">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="input"
              placeholder="Sunday chicken bowl"
              maxLength={60}
              autoFocus
            />
          </Field>
          <Field label="Notes" hint="optional">
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="input"
              placeholder="Meal-prep staple"
              maxLength={100}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Prep (min)" hint="optional">
            <input type="number" value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} className="input" />
          </Field>
          <Field label="Cook (min)" hint="optional">
            <input type="number" value={cookMinutes} onChange={(e) => setCookMinutes(e.target.value)} className="input" />
          </Field>
          <Field label="Servings" hint="optional">
            <input type="number" value={servings} onChange={(e) => setServings(e.target.value)} className="input" />
          </Field>
        </div>
        <Field label="Cookware" hint="optional">
          <input value={cookware} onChange={(e) => setCookware(e.target.value)} className="input" placeholder="Sheet pan, skillet, rice cooker" maxLength={120} />
        </Field>
        <Field label="Steps" hint="one per line">
          <textarea value={steps.join("\n")} onChange={(e) => setSteps(e.target.value.split("\n"))} className="input min-h-[90px] resize-none" placeholder="1. Preheat oven to 200°C.&#10;2. ..." />
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-medium uppercase tracking-[0.09em] text-zinc-500">Ingredients</p>
            <span className="text-[10px] tabular text-zinc-600">{formatNumber(rawWeight)} g raw</span>
          </div>
          <div className="space-y-2">
            {rows.map((row) => {
              const food = state.foods.find((candidate) => candidate.id === row.foodId);
              const rowCalories = food
                ? (food.nutrientsPer100g.calories * (Number(row.grams) || 0)) / 100
                : 0;
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-[minmax(0,1fr)_82px_32px] items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.018] p-2"
                >
                  <div className="relative min-w-0">
                    <select
                      value={row.foodId}
                      onChange={(event) => updateRow(row.key, { foodId: event.target.value })}
                      className="input h-9 truncate py-0 pr-7 text-[12px] [color-scheme:dark]"
                      aria-label="Ingredient"
                    >
                      {groupedFoods.map(([category, foods]) => (
                        <optgroup key={category} label={category}>
                          {foods.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div className="relative">
                    <input
                      value={row.grams}
                      onChange={(event) => updateRow(row.key, { grams: event.target.value })}
                      type="number"
                      min="1"
                      step="1"
                      className="input input-no-spinner h-9 py-0 pr-6 text-right font-mono text-[12px] tabular"
                      aria-label="Ingredient grams"
                    />
                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-zinc-600">
                      g
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-white/[0.05] hover:text-zinc-300 disabled:opacity-30"
                    disabled={rows.length === 1}
                    aria-label="Remove ingredient"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <div className="col-span-full -mt-1 flex items-center justify-between px-1">
                    <span className="text-[9px] text-zinc-700">
                      {food?.servingLabel} · {food?.servingGrams} g
                    </span>
                    <span className="text-[9px] tabular text-zinc-600">{formatNumber(rowCalories)} kcal</span>
                  </div>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setRows((current) => [...current, newRow(state.foods[0]?.id ?? "")])}
            className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.09] text-[11px] font-medium text-zinc-500 transition hover:border-white/[0.16] hover:bg-white/[0.025] hover:text-zinc-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Add ingredient
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_1fr] sm:items-start">
          <Field label="Finished cooked weight" hint="required">
            <div className="relative">
              <input
                value={cookedWeight}
                onChange={(event) => setCookedWeight(event.target.value)}
                type="number"
                min="1"
                step="1"
                placeholder={rawWeight ? String(Math.round(rawWeight * 0.8)) : "0"}
                className="input input-no-spinner h-12 pr-8 font-mono text-lg tabular"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-600">g</span>
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-600">
              Weigh the whole finished dish. Water loss while cooking is normal.
            </p>
          </Field>

          <div className="rounded-2xl border border-white/[0.06] bg-[#101318]/55 p-3.5">
            <div className="flex items-baseline justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">Recipe total</p>
              <p className="tabular text-sm font-semibold text-zinc-200">{formatNumber(totals.calories)} kcal</p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { label: "P", value: totals.protein, color: "#34d399" },
                { label: "C", value: totals.carbs, color: "#fbbf24" },
                { label: "F", value: totals.fat, color: "#818cf8" },
              ].map((nutrient) => (
                <div key={nutrient.label} className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-1.5">
                  <span className="text-[9px] font-medium" style={{ color: nutrient.color }}>{nutrient.label}</span>
                  <p className="tabular text-[11px] text-zinc-300">{formatNumber(nutrient.value)} g</p>
                </div>
              ))}
            </div>
            <div className={cn("mt-3 border-t border-white/[0.055] pt-2.5 text-[10px] leading-relaxed", per100g ? "text-zinc-500" : "text-zinc-700")}>
              {per100g
                ? `Per 100 g cooked: ${formatNumber(per100g.calories)} kcal · ${formatNumber(per100g.protein)} P · ${formatNumber(per100g.carbs)} C · ${formatNumber(per100g.fat)} F`
                : "Add ingredients and a cooked weight to see per-100g nutrition."}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
