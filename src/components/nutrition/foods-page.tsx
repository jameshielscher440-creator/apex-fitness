"use client";

import { useMemo, useState } from "react";
import {
  BookOpen,
  ChefHat,
  Flame,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { useApp } from "./app-provider";
import { PageHeader } from "./page-header";
import { LogFoodSheet } from "./log-food-sheet";
import { QuickAddSheet } from "./quick-add-sheet";
import { RecipeBuilderSheet } from "./recipe-builder-sheet";
import { RecipeDetailSheet } from "./recipe-detail-sheet";
import { CustomFoodSheet } from "./custom-food-sheet";
import { GroceryList } from "./grocery-list";
import { Badge, Button, Card, EmptyState, Segmented, cn } from "./ui";
import { categoryClass, FOOD_CATEGORIES } from "@/lib/nutrition/foods";
import {
  MACRO_META,
  recipePer100g,
  recipeTotals,
  recipeToLoggable,
  toLoggableItem,
} from "@/lib/nutrition/nutrition";
import { formatDate } from "@/lib/nutrition/dates";
import { formatNumber } from "@/lib/nutrition/format";
import type { LoggableItem, Recipe } from "@/lib/nutrition/types";

type Tab = "foods" | "recipes";

function perServing(item: LoggableItem): number {
  return (item.nutrientsPer100g.calories * item.servingGrams) / 100;
}

function MacroDots({
  protein,
  carbs,
  fat,
}: {
  protein: number;
  carbs: number;
  fat: number;
}) {
  return (
    <div className="flex items-center gap-2.5 text-[9px] tabular">
      <span className="flex items-center gap-1 text-emerald-300/70">
        <span className="h-1 w-1 rounded-full bg-emerald-300/80" />
        {formatNumber(protein)}P
      </span>
      <span className="flex items-center gap-1 text-amber-300/70">
        <span className="h-1 w-1 rounded-full bg-amber-300/80" />
        {formatNumber(carbs)}C
      </span>
      <span className="flex items-center gap-1 text-indigo-300/70">
        <span className="h-1 w-1 rounded-full bg-indigo-300/80" />
        {formatNumber(fat)}F
      </span>
    </div>
  );
}

function FoodCard({ item, onLog }: { item: LoggableItem; onLog: () => void }) {
  return (
    <button
      type="button"
      onClick={onLog}
      className="group flex w-full flex-col rounded-2xl border border-white/[0.065] bg-white/[0.014] p-3.5 text-left transition-all duration-150 hover:border-white/[0.13] hover:bg-white/[0.032]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.055] bg-[#1a1e26] text-xl">
          {item.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-zinc-200">{item.name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn("rounded border px-1 py-0.5 text-[8px]", categoryClass(item.category))}>
              {item.category}
            </span>
            <span className="text-[9px] text-zinc-600">
              {item.servingLabel} · {item.servingGrams} g
            </span>
          </div>
        </div>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-zinc-600 transition group-hover:border-violet-300/25 group-hover:bg-violet-300/10 group-hover:text-violet-200">
          <Plus className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-2 border-t border-white/[0.05] pt-2.5">
        <MacroDots
          protein={item.nutrientsPer100g.protein}
          carbs={item.nutrientsPer100g.carbs}
          fat={item.nutrientsPer100g.fat}
        />
        <div className="text-right">
          <span className="tabular text-[12px] font-medium text-zinc-300">
            {formatNumber(item.nutrientsPer100g.calories)}
          </span>
          <span className="ml-1 text-[9px] text-zinc-600">kcal / 100g</span>
        </div>
      </div>
    </button>
  );
}

function RecipeCard({
  recipe,
  onLog,
  onDelete,
  onView,
}: {
  recipe: Recipe;
  onLog: () => void;
  onDelete: () => void;
  onView: () => void;
}) {
  const { state } = useApp();
  const totals = recipeTotals(recipe, state.foods);
  const per100g = recipePer100g(recipe, state.foods);

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-300/[0.07] text-xl">
          🥘
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-zinc-100">{recipe.name}</p>
          <p className="mt-0.5 truncate text-[10px] text-zinc-600">
            {recipe.description || `${recipe.ingredients.length} ingredients · ${formatNumber(recipe.cookedWeightG)} g cooked`}
          </p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-700 transition hover:bg-white/[0.05] hover:text-zinc-400"
          aria-label={`Delete ${recipe.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-3.5 grid grid-cols-4 gap-1.5">
        {[
          { label: "kcal", value: totals.calories, color: MACRO_META.calories.color },
          { label: "P", value: totals.protein, color: MACRO_META.protein.color },
          { label: "C", value: totals.carbs, color: MACRO_META.carbs.color },
          { label: "F", value: totals.fat, color: MACRO_META.fat.color },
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

      <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.05] px-2.5 py-2">
        <span className="text-[9px] text-zinc-600">
          Per 100 g cooked · {formatNumber(per100g.calories)} kcal
        </span>
        <span className="text-[9px] tabular text-zinc-600">
          {formatNumber(recipe.cookedWeightG)} g yield
        </span>
      </div>

      <div className="mt-3 flex gap-2">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onView}>
          <BookOpen className="h-3 w-3" />
          View recipe
        </Button>
        <Button variant="secondary" size="sm" className="flex-1" onClick={onLog}>
          <Utensils className="h-3 w-3" />
          Log
        </Button>
      </div>
    </Card>
  );
}

export function FoodsPage() {
  const { state, selectedDate, deleteRecipe, toast } = useApp();
  const [tab, setTab] = useState<Tab>("foods");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedItem, setSelectedItem] = useState<LoggableItem | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const foods = useMemo(() => state.foods.map(toLoggableItem), [state.foods]);
  const recipeItems = useMemo(
    () =>
      [...state.recipes]
        .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.name.localeCompare(b.name))
        .map((recipe) => ({ recipe, item: recipeToLoggable(recipe, state.foods) })),
    [state.recipes, state.foods],
  );

  const categories = useMemo(() => {
    const present = new Set(state.foods.map((food) => food.category));
    return FOOD_CATEGORIES.filter((item) => item === "All" || present.has(item));
  }, [state.foods]);

  const filteredFoods = useMemo(() => {
    const term = query.trim().toLowerCase();
    return foods.filter((item) => {
      const categoryMatch = category === "All" || item.category === category;
      if (!categoryMatch) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.aliases.some((alias) => alias.toLowerCase().includes(term))
      );
    });
  }, [foods, query, category]);

  const filteredRecipes = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return recipeItems;
    return recipeItems.filter(({ recipe, item }) => {
      return (
        recipe.name.toLowerCase().includes(term) ||
        recipe.description.toLowerCase().includes(term) ||
        item.aliases.some((alias) => alias.toLowerCase().includes(term))
      );
    });
  }, [recipeItems, query]);

  const uniqueCategories = new Set(state.foods.map((food) => food.category)).size;

  function openItem(item: LoggableItem) {
    setSelectedItem(item);
    setLogOpen(true);
  }

  function deleteSavedRecipe(recipe: Recipe) {
    const confirmed = window.confirm(`Delete “${recipe.name}” from your recipes?`);
    if (!confirmed) return;
    deleteRecipe(recipe.id);
    toast("Recipe deleted", `${recipe.name} was removed from your library.`);
  }

  return (
    <div>
      <PageHeader
        eyebrow={
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300/80" />
            Food library · {formatDate(selectedDate, "EEE, MMM d")}
          </>
        }
        title="Know what you're eating."
        description="A small, curated whole-food database with honest portion math — plus your own recipes, logged by cooked weight."
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => setQuickOpen(true)}>
              <Sparkles className="h-4 w-4 text-amber-300" />
              Quick add
            </Button>
            <Button size="md" onClick={() => { setEditingRecipe(null); setRecipeOpen(true); }}>
              <ChefHat className="h-4 w-4" />
              New recipe
            </Button>
            <CustomFoodSheet />
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: "Whole foods", value: String(state.foods.length), icon: BookOpen },
          { label: "Categories", value: String(uniqueCategories), icon: Utensils },
          { label: "Saved recipes", value: String(state.recipes.length), icon: ChefHat },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="flex items-center gap-3 p-3 sm:p-3.5">
              <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.025] text-zinc-500 sm:flex">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[8px] font-semibold uppercase tracking-[0.11em] text-zinc-600">
                  {stat.label}
                </p>
                <p className="tabular mt-0.5 text-[18px] font-semibold leading-none tracking-[-0.03em] text-zinc-100">
                  {stat.value}
                </p>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          value={tab}
          onChange={(next) => {
            setTab(next);
            setQuery("");
          }}
          options={[
            { value: "foods", label: "Whole foods", icon: BookOpen },
            { value: "recipes", label: "My recipes", icon: ChefHat },
          ]}
          className="w-full sm:w-[280px]"
        />
        <div className="relative w-full sm:max-w-[300px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={tab === "foods" ? "Search the library…" : "Search your recipes…"}
            className="input h-10 pl-10 pr-9 text-[13px]"
            aria-label={tab === "foods" ? "Search foods" : "Search recipes"}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {tab === "foods" ? (
        <>
          <div className="scrollbar-hidden -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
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

          <div className="mb-2.5 flex items-center justify-between px-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
              {category === "All" ? "Food database" : category}
            </p>
            <p className="text-[10px] tabular text-zinc-700">{filteredFoods.length} items</p>
          </div>

          {filteredFoods.length > 0 ? (
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {filteredFoods.map((item) => (
                <FoodCard key={item.id} item={item} onLog={() => openItem(item)} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="Nothing in this corner of the pantry"
              detail={`No foods match “${query}”. Try a shorter search, or add the meal with quick macros.`}
              action={
                <Button variant="secondary" size="sm" onClick={() => setQuickOpen(true)}>
                  <Sparkles className="h-3.5 w-3.5" />
                  Quick-add macros
                </Button>
              }
            />
          )}
        </>
      ) : (
        <div>
          {filteredRecipes.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredRecipes.map(({ recipe }) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onLog={() => openItem(recipeToLoggable(recipe, state.foods))}
                  onDelete={() => deleteSavedRecipe(recipe)}
                  onView={() => setViewingRecipe(recipe)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ChefHat}
              title={state.recipes.length ? "No matching recipes" : "Your kitchen, quantified"}
              detail={
                state.recipes.length
                  ? `No recipes match “${query}”. Clear the search to see everything you've saved.`
                  : "Build a recipe from ingredients, weigh the finished dish, and log any portion by the gram — no more guessing what a serving is."
              }
              action={
                <Button size="sm" onClick={() => setRecipeOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Build your first recipe
                </Button>
              }
            />
          )}
        </div>
      )}

      <Card className="mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/15 bg-amber-300/[0.06] text-amber-300">
            <Flame className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[11px] font-medium text-zinc-300">Portions are the quiet variable.</p>
            <p className="mt-0.5 max-w-xl text-[10px] leading-relaxed text-zinc-600">
              Weigh foods raw when you can, cooked when you must — and stay consistent. Accuracy
              beats precision over weeks, and your trend weight catches the difference.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone="muted">{formatNumber(state.entries.length)} entries logged</Badge>
          <Badge tone="violet">{formatDate(selectedDate, "MMM d")}</Badge>
        </div>
      </Card>

      <LogFoodSheet
        open={logOpen}
        onClose={() => setLogOpen(false)}
        initialItem={selectedItem}
        defaultMeal="breakfast"
        onQuickAdd={() => {
          setLogOpen(false);
          setQuickOpen(true);
        }}
      />
      <QuickAddSheet open={quickOpen} onClose={() => setQuickOpen(false)} defaultMeal="breakfast" />
      <GroceryList />
      <RecipeDetailSheet
        recipe={viewingRecipe}
        open={Boolean(viewingRecipe)}
        onClose={() => setViewingRecipe(null)}
        onLog={() => {
          if (viewingRecipe) openItem(recipeToLoggable(viewingRecipe, state.foods));
          setViewingRecipe(null);
        }}
        onEdit={(recipe) => {
          setEditingRecipe(recipe);
          setViewingRecipe(null);
          setRecipeOpen(true);
        }}
      />
      <RecipeBuilderSheet open={recipeOpen} onClose={() => { setRecipeOpen(false); setEditingRecipe(null); }} initialRecipe={editingRecipe} />
    </div>
  );
}
