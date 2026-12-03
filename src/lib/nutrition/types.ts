export type Goal = "cut" | "maintain" | "gain";
export type CoachingMode = "coached" | "collaborative" | "manual";
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snacks";
export type UnitPreference = "kg" | "lb";

export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  potassium: number;
  iron: number;
  calcium: number;
  vitaminD: number;
}

export type MacroKey = "calories" | "protein" | "carbs" | "fat" | "fiber";
export type MicroKey = "fiber" | "sodium" | "potassium" | "iron" | "calcium" | "vitaminD";

export interface Food {
  id: string;
  name: string;
  category: string;
  servingLabel: string;
  servingGrams: number;
  nutrientsPer100g: Nutrients;
  aliases: string[];
  emoji: string;
}

export interface RecipeIngredient {
  foodId: string;
  grams: number;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  ingredients: RecipeIngredient[];
  cookedWeightG: number;
  createdAt?: string;
  updatedAt?: string;
  prepMinutes?: number;
  cookMinutes?: number;
  servings?: number;
  cookware?: string;
  mealPrep?: string;
  steps?: string[];
  tags?: string[];
}

export interface Targets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  potassium: number;
  iron: number;
  calcium: number;
  vitaminD: number;
}

export interface CarbCycling {
  enabled: boolean;
  highDays: number[];
  carbSwingPct: number;
}

export interface Profile {
  name: string;
  sex: "male" | "female";
  age: number;
  heightCm: number;
  activityFactor: number;
  goal: Goal;
  /** Signed percentage of bodyweight per week. Cut is negative, gain positive. */
  ratePct: number;
  goalWeightKg: number;
  proteinPerKg: number;
  fatPerKg: number;
  mode: CoachingMode;
  carbCycling: CarbCycling;
  unitPreference: UnitPreference;
  startedAt: string;
}

export interface FoodEntry {
  id: string;
  date: string;
  meal: MealSlot;
  time: string;
  name: string;
  foodId?: string;
  recipeId?: string;
  source: "food" | "recipe" | "quick";
  amount: number;
  unit: "g" | "serving";
  grams: number;
  nutrients: Nutrients;
}

export interface WeighIn {
  id: string;
  date: string;
  weightKg: number;
  updatedAt?: string;
}

export interface CheckIn {
  id: string;
  date: string;
  windowStart: string;
  windowEnd: string;
  daysLogged: number;
  avgCalories: number;
  avgProtein: number;
  avgFiber: number;
  trendStart: number;
  trendEnd: number;
  previousTdee: number;
  estimatedTdee: number;
  previousTargets: Targets;
  newTargets: Targets;
  applied: boolean;
  mode: CoachingMode;
  note: string;
}

export interface AppState {
  version: 1;
  createdAt: string;
  profile: Profile;
  targets: Targets;
  foods: Food[];
  recipes: Recipe[];
  entries: FoodEntry[];
  weighIns: WeighIn[];
  checkIns: CheckIn[];
  /** Tombstones, keyed like `entry:<id>` or `recipe:<id>`, so deletes survive sync. */
  deleted?: Record<string, string>;
  /** Set once the user resets/wipes to zero; blocks re-seeding sample data. */
  hasResetToZero?: boolean;
}

export interface WeightPoint {
  date: string;
  scale: number | null;
  trend: number | null;
  intake: number | null;
  targetCalories: number | null;
}

export interface TdeePoint {
  date: string;
  tdee: number;
  intake: number;
}

export interface DayTotals extends Nutrients {
  entries: number;
  datesLogged: number;
}

export interface DailySummary {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  entryCount: number;
}

export interface CheckInPreview {
  windowStart: string;
  windowEnd: string;
  daysLogged: number;
  avgCalories: number;
  avgProtein: number;
  avgFiber: number;
  trendStart: number;
  trendEnd: number;
  rawTdee: number;
  estimatedTdee: number;
  previousTdee: number;
  previousTargets: Targets;
  recommendedTargets: Targets;
  targetDelta: number;
  lastSevenCalories: DailySummary[];
}

export interface DayTargetInfo {
  targets: Targets;
  cycleKind: "high" | "low" | "none";
  carbDelta: number;
}

export interface LoggableItem {
  id: string;
  name: string;
  category: string;
  servingLabel: string;
  servingGrams: number;
  nutrientsPer100g: Nutrients;
  aliases: string[];
  emoji: string;
  isRecipe?: boolean;
  recipe?: Recipe;
}
