"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  Clock3,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useApp } from "./app-provider";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  IconButton,
  Modal,
  Segmented,
  cn,
} from "./ui";
import { categoryClass } from "@/lib/nutrition/foods";
import { MEAL_META, createEntryFromItem, recipeToLoggable, toLoggableItem } from "@/lib/nutrition/nutrition";
import { MEAL_SLOTS } from "@/lib/nutrition/constants";
import { clamp, formatNumber, round } from "@/lib/nutrition/format";
import type { LoggableItem, MealSlot } from "@/lib/nutrition/types";

const MEAL_OPTIONS = MEAL_SLOTS.map((meal) => ({
  value: meal,
  label: MEAL_META[meal].label,
}));

function perServing(item: LoggableItem): number {
  return Math.round((item.nutrientsPer100g.calories * item.servingGrams) / 100);
}

export function LogFoodSheet({
  open,
  onClose,
  defaultMeal = "breakfast",
  initialItem = null,
  onQuickAdd,
}: {
  open: boolean;
  onClose: () => void;
  defaultMeal?: MealSlot;
  initialItem?: LoggableItem | null;
  onQuickAdd?: () => void;
}) {
  const { state, addEntry, toast, selectedDate } = useApp();
  const [selected, setSelected] = useState<LoggableItem | null>(initialItem);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [amount, setAmount] = useState("100");
  const [unit, setUnit] = useState<"g" | "serving">("g");
  const [meal, setMeal] = useState<MealSlot>(defaultMeal);
  const [time, setTime] = useState(MEAL_META[defaultMeal].defaultTime);

  const items = useMemo(() => {
    const foods = state.foods.map(toLoggableItem);
    const recipes = state.recipes.map((recipe) => recipeToLoggable(recipe, state.foods));
    return [...foods, ...recipes];
  }, [state.foods, state.recipes]);

  const categories = useMemo(() => {
    const set = new Set([
      "All",
      "Protein",
      "Grains & Starches",
      "Produce",
      "Dairy & Eggs",
      "Fats & Nuts",
      "Pantry & Supplements",
    ]);
    if (state.recipes.length > 0) set.add("Recipes");
    return [...set];
  }, [state.recipes.length]);

  const recentItems = useMemo(() => {
    const seen = new Map<string, number>();
    const sorted = [...state.entries].sort((a, b) =>
      `${b.date}-${b.time}`.localeCompare(`${a.date}-${a.time}`),
    );
    for (const entry of sorted) {
      const id = entry.foodId ?? entry.recipeId;
      if (!id || seen.has(id)) continue;
      seen.set(id, seen.size);
      if (seen.size >= 5) break;
    }
    return [...seen.keys()]
      .map((id) => items.find((item) => item.id === id))
      .filter((item): item is LoggableItem => Boolean(item));
  }, [state.entries, items]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      const categoryMatch = category === "All" || item.category === category;
      if (!categoryMatch) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.aliases.some((alias) => alias.toLowerCase().includes(term))
      );
    });
  }, [items, query, category]);

  useEffect(() => {
    if (!open) return;
    setSelected(initialItem);
    setQuery("");
    setCategory("All");
    setMeal(defaultMeal);
    setTime(MEAL_META[defaultMeal].defaultTime);
    setUnit("g");
    setAmount("100");
  }, [open, initialItem, defaultMeal]);

  const numericAmount = Number.parseFloat(amount);
  const grams =
    Number.isFinite(numericAmount) && numericAmount > 0
      ? unit === "g"
        ? numericAmount
        : numericAmount * (selected?.servingGrams ?? 100)
      : 0;
  const preview = selected
    ? {
        calories: (selected.nutrientsPer100g.calories * grams) / 100,
        protein: (selected.nutrientsPer100g.protein * grams) / 100,
        carbs: (selected.nutrientsPer100g.carbs * grams) / 100,
        fat: (selected.nutrientsPer100g.fat * grams) / 100,
        fiber: (selected.nutrientsPer100g.fiber * grams) / 100,
      }
    : null;

  function selectItem(item: LoggableItem) {
    setSelected(item);
    setUnit("g");
    setAmount("100");
    if (item.isRecipe) setUnit("g");
  }

  function changeUnit(nextUnit: "g" | "serving") {
    if (!selected || nextUnit === unit) return;
    if (nextUnit === "g") {
      setAmount(String(Math.max(1, Math.round(grams))));
    } else {
      setAmount(String(round(clamp(grams / selected.servingGrams, 0.1, 20), 1)));
    }
    setUnit(nextUnit);
  }

  function applyPreset(value: number) {
    setAmount(String(value));
  }

  function submit() {
    if (!selected || !preview || grams <= 0) return;
    const entry = createEntryFromItem(selected, {
      date: selectedDate,
      meal,
      time,
      amount: numericAmount,
      unit,
    });
    const { id: _id, ...payload } = entry;
    addEntry(payload);
    toast(
      `${selected.name} added`,
      `${formatNumber(entry.nutrients.calories)} kcal · ${MEAL_META[meal].label.toLowerCase()}`,
    );
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log food"
      subtitle={
        selected
          ? "Set the portion, meal, and time."
          : "Search whole foods, your recipes, or a recent meal."
      }
      size="lg"
      bodyClassName={selected ? "pb-4" : "px-0 pb-4 sm:px-0"}
      footer={
        selected ? (
          <div className="flex items-center gap-3">
            {onQuickAdd ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onQuickAdd();
                }}
                className="hidden text-xs font-medium text-zinc-500 transition hover:text-zinc-300 sm:block"
              >
                Just macros?
              </button>
            ) : null}
            <Button
              size="lg"
              className="ml-auto w-full sm:w-auto"
              onClick={submit}
              disabled={!preview || grams <= 0 || Number.isNaN(numericAmount)}
            >
              <Plus className="h-4 w-4" />
              Add {preview ? formatNumber(preview.calories) : 0} kcal to {MEAL_META[meal].label}
            </Button>
          </div>
        ) : undefined
      }
    >
      {selected && preview ? (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-200"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back to search
          </button>

          <div className="flex items-start gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-[#1d212a] text-2xl">
              {selected.emoji}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-[15px] font-medium text-zinc-100">{selected.name}</h3>
                {selected.isRecipe ? <Badge tone="violet">Recipe</Badge> : null}
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                {selected.isRecipe
                  ? `${formatNumber(selected.nutrientsPer100g.calories)} kcal per 100 g cooked`
                  : `${selected.servingLabel} · ${formatNumber(perServing(selected))} kcal · ${selected.servingGrams} g`}
              </p>
            </div>
            <div className="text-right">
              <p className="tabular text-[22px] font-semibold tracking-[-0.03em] text-zinc-50">
                {formatNumber(preview.calories)}
              </p>
              <p className="text-[10px] uppercase tracking-[0.1em] text-zinc-600">kcal</p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Protein", value: preview.protein, color: "#34d399" },
              { label: "Carbs", value: preview.carbs, color: "#fbbf24" },
              { label: "Fat", value: preview.fat, color: "#818cf8" },
              { label: "Fiber", value: preview.fiber, color: "#38bdf8" },
            ].map((nutrient) => (
              <div
                key={nutrient.label}
                className="rounded-xl border border-white/[0.06] bg-[#101318]/50 px-2.5 py-2.5"
              >
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: nutrient.color }} />
                  <span className="text-[9px] font-medium uppercase tracking-[0.08em] text-zinc-600">
                    {nutrient.label}
                  </span>
                </div>
                <p className="tabular mt-1.5 text-sm font-medium text-zinc-200">
                  {nutrient.value.toFixed(1)}
                  <span className="ml-0.5 text-[10px] font-normal text-zinc-600">g</span>
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <Field
              label="Amount"
              hint={unit === "serving" ? `1 serving = ${selected.servingGrams} g` : "grams"}
            >
              <div className="relative">
                <input
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  type="number"
                  min={unit === "g" ? 1 : 0.1}
                  step={unit === "g" ? 1 : 0.1}
                  className="input input-no-spinner h-12 pr-14 font-mono text-lg font-medium tabular"
                  aria-label="Food amount"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs text-zinc-600">
                  {unit === "g" ? "g" : "serving"}
                </span>
              </div>
            </Field>
            {!selected.isRecipe ? (
              <Segmented
                value={unit}
                onChange={changeUnit}
                options={[
                  { value: "g", label: "Grams" },
                  { value: "serving", label: "Serving" },
                ]}
                className="w-full sm:w-[190px]"
              />
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {(unit === "g" ? [50, 100, 150, 200] : [0.5, 1, 1.5, 2]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className={cn(
                  "h-8 rounded-lg border px-3 text-[11px] font-medium tabular transition",
                  Number(amount) === preset
                    ? "border-violet-400/30 bg-violet-400/10 text-violet-200"
                    : "border-white/[0.07] bg-white/[0.025] text-zinc-400 hover:bg-white/[0.05]",
                )}
              >
                {preset}
                {unit === "g" ? "g" : "×"}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.09em] text-zinc-500">Meal</p>
              <Segmented
                value={meal}
                onChange={(nextMeal) => {
                  setMeal(nextMeal);
                  setTime(MEAL_META[nextMeal].defaultTime);
                }}
                options={MEAL_OPTIONS}
                size="sm"
              />
            </div>
            <Field label="Time">
              <div className="relative">
                <Clock3 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
                <input
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  type="time"
                  className="input input-no-spinner h-10 pl-9 tabular"
                  aria-label="Log time"
                />
              </div>
            </Field>
          </div>
        </div>
      ) : (
        <div>
          <div className="sticky top-0 z-10 bg-[#111419]/95 px-5 pb-3 backdrop-blur sm:px-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search chicken, oats, whey…"
                className="input h-11 pl-10 pr-10"
                aria-label="Search foods"
                autoFocus
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="scrollbar-hidden -mx-5 mt-3 flex gap-1.5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
              {categories.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  className={cn(
                    "h-7 shrink-0 rounded-full border px-2.5 text-[10px] font-medium transition",
                    category === item
                      ? "border-zinc-200/20 bg-zinc-100 text-zinc-900"
                      : "border-white/[0.07] bg-white/[0.025] text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-300",
                  )}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="px-5 pt-4 sm:px-6">
            {recentItems.length > 0 && !query && category === "All" ? (
              <div className="mb-4">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
                  Recently logged
                </p>
                <div className="scrollbar-hidden -mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5 sm:-mx-6 sm:px-6">
                  {recentItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item)}
                      className="food-row flex min-w-[148px] max-w-[180px] items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5 text-left hover:border-white/[0.12] hover:bg-white/[0.045]"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1d212a] text-base">
                        {item.emoji}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[11px] font-medium text-zinc-300">{item.name}</span>
                        <span className="mt-0.5 block text-[10px] tabular text-zinc-600">
                          {formatNumber(perServing(item))} kcal
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
                {query ? "Search results" : category === "All" ? "Food database" : category}
              </p>
              <p className="text-[10px] tabular text-zinc-700">{filtered.length} items</p>
            </div>

            {filtered.length > 0 ? (
              <div className="divide-y divide-white/[0.055] overflow-hidden rounded-2xl border border-white/[0.06]">
                {filtered.map((item) => (
                  <button
                    key={`${item.isRecipe ? "recipe" : "food"}-${item.id}`}
                    type="button"
                    onClick={() => selectItem(item)}
                    className="food-row flex w-full items-center gap-3 bg-white/[0.018] px-3 py-3 text-left hover:bg-white/[0.04]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.06] bg-[#1a1e26] text-xl">
                      {item.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-zinc-200">{item.name}</span>
                        {item.isRecipe ? (
                          <span className="shrink-0 rounded border border-violet-400/20 bg-violet-400/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-violet-300">
                            Recipe
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-600">
                        <span>{item.servingLabel}</span>
                        <span className="h-0.5 w-0.5 rounded-full bg-zinc-700" />
                        <span>{item.servingGrams} g</span>
                        {!item.isRecipe ? (
                          <span className={cn("rounded border px-1 py-0.5 text-[8px]", categoryClass(item.category))}>
                            {item.category}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="tabular block text-[12px] font-medium text-zinc-300">
                        {formatNumber(perServing(item))}
                      </span>
                      <span className="block text-[9px] uppercase tracking-wider text-zinc-700">kcal</span>
                    </span>
                    <span className="ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-zinc-500 transition group-hover:text-zinc-200">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="pt-2">
                <EmptyState
                  icon={Search}
                  title="No foods found"
                  detail={`Nothing matches “${query}”. Try a simpler term, or log raw macros instead.`}
                  action={
                    onQuickAdd ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onQuickAdd();
                        }}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Quick-add macros
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            )}

            {onQuickAdd ? (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 sm:hidden">
                <p className="text-[11px] text-zinc-500">In a hurry?</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onQuickAdd();
                  }}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-violet-300"
                >
                  <Sparkles className="h-3 w-3" />
                  Quick-add macros
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
