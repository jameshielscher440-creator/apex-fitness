import {
  addDaysToKey,
  daysBetweenKeys,
  getLastNDates,
  todayKey,
  weekdayOf,
  yesterdayKey,
} from "./dates";
import { clamp, pct, round, roundTo, uid } from "./format";
import type {
  AppState,
  CheckInPreview,
  DailySummary,
  DayTargetInfo,
  Food,
  FoodEntry,
  LoggableItem,
  MealSlot,
  Nutrients,
  Profile,
  Recipe,
  Targets,
  TdeePoint,
  WeightPoint,
} from "./types";

export const NUTRIENT_KEYS = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sodium",
  "potassium",
  "iron",
  "calcium",
  "vitaminD",
] as const;

export const ZERO_NUTRIENTS: Nutrients = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sodium: 0,
  potassium: 0,
  iron: 0,
  calcium: 0,
  vitaminD: 0,
};

export const MACRO_META = {
  calories: {
    label: "Calories",
    unit: "kcal",
    color: "#c4b5fd",
    soft: "rgba(196, 181, 253, 0.12)",
  },
  protein: {
    label: "Protein",
    unit: "g",
    color: "#34d399",
    soft: "rgba(52, 211, 153, 0.12)",
  },
  carbs: {
    label: "Carbs",
    unit: "g",
    color: "#fbbf24",
    soft: "rgba(251, 191, 36, 0.12)",
  },
  fat: {
    label: "Fat",
    unit: "g",
    color: "#818cf8",
    soft: "rgba(129, 140, 248, 0.12)",
  },
  fiber: {
    label: "Fiber",
    unit: "g",
    color: "#38bdf8",
    soft: "rgba(56, 189, 248, 0.12)",
  },
} as const;

export const MICRO_META = [
  {
    key: "fiber",
    label: "Fiber",
    unit: "g",
    color: "#38bdf8",
    icon: "fiber",
    blurb: "Digestion & satiety",
  },
  {
    key: "sodium",
    label: "Sodium",
    unit: "mg",
    color: "#c4b5fd",
    icon: "sodium",
    blurb: "Electrolyte balance",
  },
  {
    key: "potassium",
    label: "Potassium",
    unit: "mg",
    color: "#34d399",
    icon: "potassium",
    blurb: "Hydration & recovery",
  },
  {
    key: "iron",
    label: "Iron",
    unit: "mg",
    color: "#fbbf24",
    icon: "iron",
    blurb: "Oxygen transport",
  },
  {
    key: "calcium",
    label: "Calcium",
    unit: "mg",
    color: "#93c5fd",
    icon: "calcium",
    blurb: "Bone health",
  },
  {
    key: "vitaminD",
    label: "Vitamin D",
    unit: "µg",
    color: "#f0abfc",
    icon: "vitaminD",
    blurb: "Immune & bone health",
  },
] as const;

export const MEAL_META: Record<MealSlot, { label: string; defaultTime: string }> = {
  breakfast: { label: "Breakfast", defaultTime: "08:00" },
  lunch: { label: "Lunch", defaultTime: "12:30" },
  dinner: { label: "Dinner", defaultTime: "19:00" },
  snacks: { label: "Snacks", defaultTime: "16:00" },
};

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce<Nutrients>((total, item) => {
    for (const key of NUTRIENT_KEYS) {
      total[key] += Number(item[key]) || 0;
    }
    return total;
  }, { ...ZERO_NUTRIENTS });
}

export function roundNutrients(nutrients: Nutrients): Nutrients {
  return {
    calories: round(nutrients.calories),
    protein: round(nutrients.protein, 1),
    carbs: round(nutrients.carbs, 1),
    fat: round(nutrients.fat, 1),
    fiber: round(nutrients.fiber, 1),
    sodium: round(nutrients.sodium),
    potassium: round(nutrients.potassium),
    iron: round(nutrients.iron, 1),
    calcium: round(nutrients.calcium),
    vitaminD: round(nutrients.vitaminD, 1),
  };
}

export function scaleNutrients(per100g: Nutrients, grams: number): Nutrients {
  const factor = Math.max(0, grams) / 100;
  return NUTRIENT_KEYS.reduce<Nutrients>((scaled, key) => {
    scaled[key] = per100g[key] * factor;
    return scaled;
  }, { ...ZERO_NUTRIENTS });
}

export function macrosCalories(protein: number, carbs: number, fat: number): number {
  return protein * 4 + carbs * 4 + fat * 9;
}

export function formulaTdee(profile: Profile, weightKg: number): number {
  const base =
    10 * weightKg +
    6.25 * profile.heightCm -
    5 * profile.age +
    (profile.sex === "male" ? 5 : -161);
  return Math.round(base * profile.activityFactor);
}

function microTargets(profile: Profile, calories: number): Pick<
  Targets,
  "fiber" | "sodium" | "potassium" | "iron" | "calcium" | "vitaminD"
> {
  return {
    fiber: Math.round((calories / 1000) * 14),
    sodium: 2300,
    potassium: 3500,
    iron: profile.sex === "female" ? 18 : 8,
    calcium: 1000,
    vitaminD: 20,
  };
}

export function buildTargets(profile: Profile, weightKg: number, tdee: number): Targets {
  const weeklyRateKg = (profile.ratePct / 100) * weightKg;
  const dailyDelta = (weeklyRateKg * 7700) / 7;
  const minimum = profile.sex === "female" ? 1250 : 1500;
  const maximum = Math.max(minimum, 6000);
  const rawCalories = clamp(tdee + dailyDelta, minimum, maximum);
  const calories = roundTo(rawCalories, 10);
  const protein = Math.max(40, Math.round(profile.proteinPerKg * weightKg));
  const fat = Math.max(20, Math.round(profile.fatPerKg * weightKg));
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  const finalCalories = Math.round(macrosCalories(protein, carbs, fat));
  return {
    calories: finalCalories,
    protein,
    carbs,
    fat,
    ...microTargets(profile, finalCalories),
  };
}

export function getDayTargetInfo(
  targets: Targets,
  profile: Profile,
  date: string,
): DayTargetInfo {
  const { carbCycling } = profile;
  if (!carbCycling.enabled || carbCycling.highDays.length === 0 || carbCycling.highDays.length >= 7) {
    return { targets, cycleKind: "none", carbDelta: 0 };
  }

  const day = weekdayOf(date);
  const highCount = carbCycling.highDays.length;
  const lowCount = 7 - highCount;
  const highAdd = Math.round(targets.carbs * (carbCycling.carbSwingPct / 100));
  const lowSubtract = Math.round((highAdd * highCount) / Math.max(1, lowCount));

  if (carbCycling.highDays.includes(day)) {
    const carbs = targets.carbs + highAdd;
    return {
      targets: {
        ...targets,
        carbs,
        calories: Math.round(macrosCalories(targets.protein, carbs, targets.fat)),
      },
      cycleKind: "high",
      carbDelta: highAdd,
    };
  }

  const adjustedCarbs = Math.max(50, targets.carbs - lowSubtract);
  return {
    targets: {
      ...targets,
      carbs: adjustedCarbs,
      calories: Math.round(macrosCalories(targets.protein, adjustedCarbs, targets.fat)),
    },
    cycleKind: "low",
    carbDelta: adjustedCarbs - targets.carbs,
  };
}

export function createQuickEntry(input: {
  date: string;
  meal: MealSlot;
  time: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}): FoodEntry {
  return {
    id: uid("entry"),
    date: input.date,
    meal: input.meal,
    time: input.time,
    name: input.name.trim() || "Quick add",
    source: "quick",
    amount: 1,
    unit: "serving",
    grams: 0,
    nutrients: {
      ...ZERO_NUTRIENTS,
      calories: Math.max(0, input.calories),
      protein: Math.max(0, input.protein),
      carbs: Math.max(0, input.carbs),
      fat: Math.max(0, input.fat),
      fiber: Math.max(0, input.fiber),
    },
  };
}

export function createEntryFromItem(
  item: LoggableItem,
  input: {
    date: string;
    meal: MealSlot;
    time: string;
    amount: number;
    unit: "g" | "serving";
  },
): FoodEntry {
  const grams =
    input.unit === "g" ? input.amount : input.amount * item.servingGrams;
  return {
    id: uid("entry"),
    date: input.date,
    meal: input.meal,
    time: input.time,
    name: item.name,
    foodId: item.isRecipe ? undefined : item.id,
    recipeId: item.isRecipe ? item.id : undefined,
    source: item.isRecipe ? "recipe" : "food",
    amount: input.amount,
    unit: input.unit,
    grams,
    nutrients: roundNutrients(scaleNutrients(item.nutrientsPer100g, grams)),
  };
}

export function entryAmountLabel(entry: FoodEntry): string {
  if (entry.source === "quick") return "Quick add";
  if (entry.unit === "serving") {
    const servings = round(entry.amount, 2);
    return `${servings} ${servings === 1 ? "serving" : "servings"} · ${Math.round(entry.grams)} g`;
  }
  return `${Math.round(entry.amount)} g`;
}

export function getEntriesForDate(entries: FoodEntry[], date: string): FoodEntry[] {
  return entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function getMealEntries(entries: FoodEntry[], date: string, meal: MealSlot): FoodEntry[] {
  return getEntriesForDate(entries, date).filter((entry) => entry.meal === meal);
}

export function dayNutrients(entries: FoodEntry[], date: string): Nutrients {
  return sumNutrients(getEntriesForDate(entries, date).map((entry) => entry.nutrients));
}

export function buildDailySummaries(entries: FoodEntry[], dates: string[]): DailySummary[] {
  return dates.map((date) => {
    const dayEntries = getEntriesForDate(entries, date);
    const totals = sumNutrients(dayEntries.map((entry) => entry.nutrients));
    return {
      date,
      calories: round(totals.calories),
      protein: round(totals.protein),
      carbs: round(totals.carbs),
      fat: round(totals.fat),
      fiber: round(totals.fiber),
      entryCount: dayEntries.length,
    };
  });
}

export function recipeTotals(recipe: Recipe, foods: Food[]): Nutrients {
  const totals = recipe.ingredients.map((ingredient) => {
    const food = foods.find((candidate) => candidate.id === ingredient.foodId);
    return food ? scaleNutrients(food.nutrientsPer100g, ingredient.grams) : ZERO_NUTRIENTS;
  });
  return sumNutrients(totals);
}

export function recipePer100g(recipe: Recipe, foods: Food[]): Nutrients {
  if (recipe.cookedWeightG <= 0) return { ...ZERO_NUTRIENTS };
  const totals = recipeTotals(recipe, foods);
  const factor = 100 / recipe.cookedWeightG;
  return NUTRIENT_KEYS.reduce<Nutrients>((scaled, key) => {
    scaled[key] = totals[key] * factor;
    return scaled;
  }, { ...ZERO_NUTRIENTS });
}

export function toLoggableItem(food: Food): LoggableItem {
  return { ...food };
}

export function recipeToLoggable(recipe: Recipe, foods: Food[]): LoggableItem {
  return {
    id: recipe.id,
    name: recipe.name,
    category: "Recipes",
    servingLabel: "100 g cooked",
    servingGrams: 100,
    nutrientsPer100g: recipePer100g(recipe, foods),
    aliases: ["recipe", ...recipe.ingredients.map((i) => foods.find((f) => f.id === i.foodId)?.name ?? "")],
    emoji: "🥘",
    isRecipe: true,
    recipe,
  };
}

interface DailyTrend {
  date: string;
  trend: number;
}

export function computeDailyTrends(weighIns: AppState["weighIns"]): DailyTrend[] {
  if (weighIns.length === 0) return [];
  const sorted = [...weighIns].sort((a, b) => a.date.localeCompare(b.date));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const weightByDate = new Map(sorted.map((w) => [w.date, w.weightKg]));
  const firstDay = daysBetweenKeys(first.date, last.date);
  let trend = first.weightKg;
  let previousDate = first.date;
  const results: DailyTrend[] = [];

  for (let offset = 0; offset <= firstDay; offset += 1) {
    const date = addDaysToKey(first.date, offset);
    const scale = weightByDate.get(date);
    if (scale != null) {
      const gap = Math.max(1, daysBetweenKeys(previousDate, date));
      const alpha = 1 - Math.pow(1 - 0.16, gap);
      trend += alpha * (scale - trend);
      previousDate = date;
    }
    results.push({ date, trend });
  }
  return results;
}

export function buildWeightSeries(
  state: AppState,
  days = 21,
  endDate = todayKey(),
): WeightPoint[] {
  const startDate = addDaysToKey(endDate, -(days - 1));
  const allTrends = computeDailyTrends(state.weighIns);
  const trendMap = new Map(allTrends.map((point) => [point.date, point.trend]));
  const weightMap = new Map(state.weighIns.map((w) => [w.date, w.weightKg]));
  const entriesByDate = new Map<string, FoodEntry[]>();
  for (const entry of state.entries) {
    const list = entriesByDate.get(entry.date) ?? [];
    list.push(entry);
    entriesByDate.set(entry.date, list);
  }

  return Array.from({ length: days }, (_, index) => {
    const date = addDaysToKey(startDate, index);
    const dayEntries = entriesByDate.get(date) ?? [];
    const calories = dayEntries.reduce((total, entry) => total + entry.nutrients.calories, 0);
    const target = getDayTargetInfo(state.targets, state.profile, date).targets.calories;
    return {
      date,
      scale: weightMap.get(date) ?? null,
      trend: trendMap.get(date) ?? null,
      intake: dayEntries.length > 0 ? round(calories) : null,
      targetCalories: target,
    };
  });
}

function linearRegressionSlope(points: Array<{ x: number; y: number }>): number | null {
  if (points.length < 2) return null;
  const n = points.length;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;
  let numerator = 0;
  let denominator = 0;
  for (const point of points) {
    numerator += (point.x - meanX) * (point.y - meanY);
    denominator += (point.x - meanX) ** 2;
  }
  if (denominator === 0) return null;
  return numerator / denominator;
}

export function getTrendAtDate(weighIns: AppState["weighIns"], date: string): number | null {
  const trends = computeDailyTrends(weighIns);
  const relevant = trends.filter((point) => point.date <= date);
  return relevant.length > 0 ? relevant[relevant.length - 1].trend : null;
}

export function latestTrendWeight(weighIns: AppState["weighIns"]): number | null {
  const trends = computeDailyTrends(weighIns);
  return trends.length > 0 ? trends[trends.length - 1].trend : null;
}

export function latestScaleWeight(weighIns: AppState["weighIns"]): number | null {
  if (weighIns.length === 0) return null;
  return [...weighIns].sort((a, b) => a.date.localeCompare(b.date))[weighIns.length - 1]
    .weightKg;
}

export function previousTdee(state: AppState): number {
  const last = [...state.checkIns].sort((a, b) => a.date.localeCompare(b.date)).pop();
  if (last) return last.estimatedTdee;
  const weight = latestTrendWeight(state.weighIns) ?? 80;
  return formulaTdee(state.profile, weight);
}

export interface ExpenditureResult {
  tdee: number;
  rawTdee: number;
  avgCalories: number;
  daysLogged: number;
  trendStart: number | null;
  trendEnd: number | null;
  slope: number | null;
}

export function estimateExpenditure(
  state: AppState,
  endDate: string,
  windowDays = 7,
  fallback = previousTdee(state),
): ExpenditureResult {
  const dates = getLastNDates(windowDays, endDate);
  const dailyCalories = dates
    .map((date) => {
      const entries = state.entries.filter((entry) => entry.date === date);
      return entries.length > 0
        ? entries.reduce((sum, entry) => sum + entry.nutrients.calories, 0)
        : null;
    })
    .filter((value): value is number => value != null && value > 0);
  const daysLogged = dailyCalories.length;
  const avgCalories =
    daysLogged > 0 ? dailyCalories.reduce((sum, value) => sum + value, 0) / daysLogged : 0;

  const trends = computeDailyTrends(state.weighIns).filter(
    (point) => point.date >= dates[0] && point.date <= endDate,
  );
  const points = trends.map((point) => ({
    x: daysBetweenKeys(dates[0], point.date),
    y: point.trend,
  }));
  const slope = linearRegressionSlope(points);
  const trendStart = trends.length > 0 ? trends[0].trend : null;
  const trendEnd = trends.length > 0 ? trends[trends.length - 1].trend : null;

  if (daysLogged < 4 || slope == null || points.length < 3 || !trendStart || !trendEnd) {
    return {
      tdee: fallback,
      rawTdee: fallback,
      avgCalories,
      daysLogged,
      trendStart,
      trendEnd,
      slope,
    };
  }

  const rawTdee = clamp(avgCalories - slope * 7700, 1200, 6000);
  return {
    tdee: roundTo(rawTdee, 10),
    rawTdee,
    avgCalories,
    daysLogged,
    trendStart,
    trendEnd,
    slope,
  };
}

export function buildTdeeSeries(state: AppState, days = 14): TdeePoint[] {
  const points: TdeePoint[] = [];
  const end = yesterdayKey();
  const fallback = previousTdee(state);
  let smoothed = fallback;

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDaysToKey(end, -offset);
    const estimate = estimateExpenditure(state, date, 7, fallback);
    if (estimate.daysLogged < 4) continue;
    smoothed = points.length === 0 ? estimate.tdee : smoothed * 0.55 + estimate.tdee * 0.45;
    points.push({
      date,
      tdee: roundTo(smoothed, 10),
      intake: round(estimate.avgCalories),
    });
  }
  return points;
}

export function estimateCurrentTdee(state: AppState): number {
  const series = buildTdeeSeries(state, 14);
  return series.length > 0 ? series[series.length - 1].tdee : previousTdee(state);
}

export function actualWeeklyRate(weighIns: AppState["weighIns"], days = 14): number {
  const trends = computeDailyTrends(weighIns);
  if (trends.length < 2) return 0;
  const end = trends[trends.length - 1];
  const startDate = addDaysToKey(end.date, -(days - 1));
  const points = trends
    .filter((point) => point.date >= startDate)
    .map((point) => ({ x: daysBetweenKeys(startDate, point.date), y: point.trend }));
  const slope = linearRegressionSlope(points);
  return slope == null ? 0 : slope * 7;
}

export function buildCheckInPreview(state: AppState): CheckInPreview {
  const windowEnd = yesterdayKey();
  const windowStart = addDaysToKey(windowEnd, -6);
  const lastSevenCalories = buildDailySummaries(
    state.entries,
    getLastNDates(7, windowEnd),
  );
  const loggedDays = lastSevenCalories.filter((day) => day.entryCount > 0);
  const daysLogged = loggedDays.length;
  const avgCalories =
    daysLogged > 0
      ? loggedDays.reduce((sum, day) => sum + day.calories, 0) / daysLogged
      : 0;
  const avgProtein =
    daysLogged > 0
      ? loggedDays.reduce((sum, day) => sum + day.protein, 0) / daysLogged
      : 0;
  const avgFiber =
    daysLogged > 0
      ? loggedDays.reduce((sum, day) => sum + day.fiber, 0) / daysLogged
      : 0;

  const trendStart = getTrendAtDate(state.weighIns, windowStart);
  const trendEnd = getTrendAtDate(state.weighIns, windowEnd);
  const prior = previousTdee(state);
  const estimate = estimateExpenditure(state, windowEnd, 7, prior);
  const rawTdee = estimate.rawTdee;
  const estimatedTdee =
    daysLogged >= 4 ? roundTo(rawTdee * 0.7 + prior * 0.3, 10) : prior;
  const currentWeight = trendEnd ?? latestTrendWeight(state.weighIns) ?? 80;
  const recommendedTargets = buildTargets(state.profile, currentWeight, estimatedTdee);

  return {
    windowStart,
    windowEnd,
    daysLogged,
    avgCalories: round(avgCalories),
    avgProtein: round(avgProtein),
    avgFiber: round(avgFiber),
    trendStart: trendStart ?? currentWeight,
    trendEnd: currentWeight,
    rawTdee: roundTo(rawTdee, 10),
    estimatedTdee,
    previousTdee: prior,
    previousTargets: state.targets,
    recommendedTargets,
    targetDelta: recommendedTargets.calories - state.targets.calories,
    lastSevenCalories,
  };
}

export function goalProjection(
  weighIns: AppState["weighIns"],
  profile: Profile,
): { etaDate: string; weeks: number; goalWeight: number; currentWeight: number } | null {
  const currentWeight = latestTrendWeight(weighIns);
  if (!currentWeight) return null;
  const goal = profile.goalWeightKg;
  if (profile.goal === "maintain") {
    return null;
  }
  const weekly = (profile.ratePct / 100) * currentWeight;
  if (weekly === 0) return null;
  const delta = goal - currentWeight;
  if ((profile.goal === "cut" && delta >= 0) || (profile.goal === "gain" && delta <= 0)) {
    return { etaDate: todayKey(), weeks: 0, goalWeight: goal, currentWeight };
  }
  const weeks = Math.abs(delta / weekly);
  return {
    etaDate: addDaysToKey(todayKey(), Math.round(weeks * 7)),
    weeks,
    goalWeight: goal,
    currentWeight,
  };
}

export function topContributors(
  entries: FoodEntry[],
  dates: string[],
  key: "calories" | "protein",
  limit = 5,
): Array<{ name: string; value: number; emoji?: string }> {
  const dateSet = new Set(dates);
  const grouped = new Map<string, number>();
  for (const entry of entries) {
    if (!dateSet.has(entry.date)) continue;
    grouped.set(entry.name, (grouped.get(entry.name) ?? 0) + entry.nutrients[key]);
  }
  return [...grouped.entries()]
    .map(([name, value]) => ({ name, value: round(value) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function microAverage(
  entries: FoodEntry[],
  dates: string[],
  key: keyof Nutrients,
): number {
  const days = dates.filter((date) =>
    entries.some((entry) => entry.date === date),
  ).length;
  if (days === 0) return 0;
  const totals = dates.map((date) => dayNutrients(entries, date)[key]);
  return totals.reduce((sum, value) => sum + value, 0) / days;
}

export function loggingConsistency(entries: FoodEntry[], dates: string[]): number {
  const logged = dates.filter((date) => entries.some((entry) => entry.date === date)).length;
  return dates.length ? (logged / dates.length) * 100 : 0;
}

export function macroPercent(value: number, target: number): number {
  return Math.round(pct(value, target));
}

export function caloriesRemaining(consumed: number, target: number): number {
  return target - consumed;
}

export function projectionPoints(
  weighIns: AppState["weighIns"],
  profile: Profile,
  days = 14,
): Array<{ date: string; projected: number }> {
  const current = latestTrendWeight(weighIns);
  if (!current) return [];
  const weekly = (profile.ratePct / 100) * current;
  if (weekly === 0) return [];
  return Array.from({ length: days }, (_, index) => {
    const date = addDaysToKey(todayKey(), index + 1);
    return { date, projected: current + (weekly / 7) * (index + 1) };
  });
}

export function copyEntriesToDate(
  entries: FoodEntry[],
  sourceDate: string,
  targetDate: string,
  meal?: MealSlot,
): FoodEntry[] {
  return getEntriesForDate(entries, sourceDate)
    .filter((entry) => !meal || entry.meal === meal)
    .map((entry) => ({
      ...entry,
      id: uid("entry"),
      date: targetDate,
      nutrients: { ...entry.nutrients },
    }));
}
