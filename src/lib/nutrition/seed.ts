import { addDaysToKey, todayKey } from "./dates";
import { roundNutrients, scaleNutrients } from "./nutrition";
import type {
  AppState,
  CheckIn,
  FoodEntry,
  MealSlot,
  Nutrients,
  Targets,
  WeighIn,
} from "./types";
import { FOOD_BY_ID, SEED_FOODS } from "./foods";
import { EXTRA_RECIPES } from "./extra-recipes";
import { EXTRA_RECIPES_2 } from "./extra-recipes-2";

const MEAL_TIMES: Record<MealSlot, string> = {
  breakfast: "07:45",
  lunch: "12:30",
  dinner: "19:15",
  snacks: "16:00",
};

function buildTargets(): Targets {
  return {
    calories: 2340,
    protein: 179,
    carbs: 253,
    fat: 68,
    fiber: 33,
    sodium: 2300,
    potassium: 3500,
    iron: 8,
    calcium: 1000,
    vitaminD: 20,
  };
}

function priorTargets(calories: number, protein: number, fat: number, carbs: number): Targets {
  return {
    ...buildTargets(),
    calories,
    protein,
    fat,
    carbs,
    fiber: Math.round((calories / 1000) * 14),
  };
}

export function createSeedState(): AppState {
  const today = todayKey();
  const startDate = addDaysToKey(today, -20);
  const entries: FoodEntry[] = [];

  const addFood = (
    date: string,
    meal: MealSlot,
    time: string,
    foodId: string,
    grams: number,
    index: number,
  ) => {
    const food = FOOD_BY_ID.get(foodId);
    if (!food) return;
    const nutrients = roundNutrients(scaleNutrients(food.nutrientsPer100g, grams));
    entries.push({
      id: `seed_entry_${index}_${entries.length}`,
      date,
      meal,
      time,
      name: food.name,
      foodId: food.id,
      source: "food",
      amount: grams,
      unit: "g",
      grams,
      nutrients,
    });
  };

  type MenuItem = [string, number];
  type Menu = { items: MenuItem[] };

  const breakfasts: Menu[] = [
    { items: [["oats", 60], ["whey", 30], ["blueberries", 90], ["peanut-butter", 12]] },
    { items: [["eggs", 150], ["sourdough", 90], ["avocado", 55], ["spinach", 35]] },
    { items: [["greek-yogurt", 200], ["oats", 40], ["banana", 118], ["almonds", 15], ["chia", 8]] },
    { items: [["eggs", 120], ["greek-yogurt", 150], ["strawberries", 150], ["olive-oil", 5]] },
    { items: [["salmon", 120], ["sourdough", 80], ["spinach", 40], ["olive-oil", 6]] },
    { items: [["cottage-cheese", 200], ["blueberries", 120], ["chia", 12]] },
  ];
  const lunches: Menu[] = [
    { items: [["chicken-breast", 180], ["jasmine-rice", 200], ["broccoli", 150], ["olive-oil", 8]] },
    { items: [["lean-beef", 145], ["pasta", 200], ["spinach", 60], ["olive-oil", 6]] },
    { items: [["tuna", 125], ["sourdough", 90], ["greek-yogurt", 150], ["spinach", 45]] },
    { items: [["chicken-breast", 165], ["quinoa", 190], ["broccoli", 175], ["olive-oil", 7]] },
    { items: [["shrimp", 150], ["pasta", 200], ["spinach", 80], ["olive-oil", 7]] },
    { items: [["tofu", 200], ["quinoa", 180], ["edamame", 100], ["broccoli", 100], ["olive-oil", 7]] },
    { items: [["turkey-breast", 170], ["jasmine-rice", 180], ["broccoli", 150], ["olive-oil", 6]] },
  ];
  const dinners: Menu[] = [
    { items: [["salmon", 150], ["sweet-potato", 220], ["broccoli", 100], ["olive-oil", 7]] },
    { items: [["turkey-breast", 165], ["potato", 250], ["broccoli", 150], ["olive-oil", 7]] },
    { items: [["tofu", 200], ["jasmine-rice", 180], ["edamame", 100], ["olive-oil", 8]] },
    { items: [["shrimp", 150], ["quinoa", 180], ["spinach", 60], ["olive-oil", 8], ["orange", 140]] },
    { items: [["turkey-breast", 170], ["sweet-potato", 220], ["broccoli", 120], ["olive-oil", 7]] },
    { items: [["salmon", 150], ["potato", 240], ["spinach", 80], ["olive-oil", 7]] },
    { items: [["tofu", 200], ["jasmine-rice", 180], ["edamame", 100], ["broccoli", 100], ["olive-oil", 8]] },
  ];
  const afternoonSnacks: Menu[] = [
    { items: [["protein-bar", 60], ["orange", 140]] },
    { items: [["greek-yogurt", 200], ["blueberries", 100], ["chia", 10]] },
    { items: [["cottage-cheese", 150], ["strawberries", 120]] },
    { items: [["greek-yogurt", 200], ["banana", 118], ["almonds", 12]] },
    { items: [["eggs", 100], ["orange", 130]] },
  ];
  const eveningSnacks: Menu[] = [
    { items: [["whey", 30], ["milk", 200], ["banana", 118]] },
    { items: [["cottage-cheese", 150], ["almonds", 15], ["dark-chocolate", 20]] },
    { items: [["greek-yogurt", 150], ["peanut-butter", 18], ["strawberries", 100]] },
    { items: [["cottage-cheese", 150], ["chia", 10]] },
    { items: [["protein-bar", 60], ["milk", 150]] },
  ];

  for (let dayIndex = 0; dayIndex < 21; dayIndex += 1) {
    const date = addDaysToKey(startDate, dayIndex);
    const isToday = dayIndex === 20;
    const breakfast = breakfasts[dayIndex % breakfasts.length];
    const lunch = lunches[dayIndex % lunches.length];
    const dinner = dinners[dayIndex % dinners.length];
    const snack = afternoonSnacks[dayIndex % afternoonSnacks.length];
    const evening = eveningSnacks[dayIndex % eveningSnacks.length];

    for (const [foodId, grams] of breakfast.items) {
      addFood(date, "breakfast", MEAL_TIMES.breakfast, foodId, grams, dayIndex);
    }
    for (const [foodId, grams] of lunch.items) {
      addFood(date, "lunch", MEAL_TIMES.lunch === "12:30" ? "12:25" : MEAL_TIMES.lunch, foodId, grams, dayIndex);
    }
    for (const [foodId, grams] of snack.items) {
      addFood(date, "snacks", "15:50", foodId, grams, dayIndex);
    }

    if (!isToday) {
      for (const [foodId, grams] of dinner.items) {
        addFood(date, "dinner", MEAL_TIMES.dinner, foodId, grams, dayIndex);
      }
      for (const [foodId, grams] of evening.items) {
        addFood(date, "snacks", "21:10", foodId, grams, dayIndex);
      }
      if (dayIndex % 2 === 0) {
        addFood(date, "snacks", "21:25", "dark-chocolate", 15, dayIndex);
      }
    }
  }

  const weighIns: WeighIn[] = Array.from({ length: 21 }, (_, index) => {
    const idealTrend = 86.22 - 0.037 * index;
    const noise =
      Math.sin(index * 1.55) * 0.31 +
      Math.cos(index * 0.61 + 0.7) * 0.18 -
      Math.sin(index * 0.27) * 0.1;
    const weight = Math.round((idealTrend + noise) * 10) / 10;
    return {
      id: `seed_weight_${index}`,
      date: addDaysToKey(startDate, index),
      weightKg: weight,
    };
  });

  const checkInOneDate = addDaysToKey(today, -14);
  const checkInTwoDate = addDaysToKey(today, -7);
  const checkIns: CheckIn[] = [
    {
      id: "seed_checkin_1",
      date: checkInOneDate,
      windowStart: addDaysToKey(checkInOneDate, -7),
      windowEnd: addDaysToKey(checkInOneDate, -1),
      daysLogged: 7,
      avgCalories: 2386,
      avgProtein: 174,
      avgFiber: 32,
      trendStart: 86.16,
      trendEnd: 85.94,
      previousTdee: 2680,
      estimatedTdee: 2640,
      previousTargets: priorTargets(2400, 180, 69, 264),
      newTargets: priorTargets(2360, 180, 69, 254),
      applied: true,
      mode: "collaborative",
      note: "Calibrated after two weeks of consistent logging.",
    },
    {
      id: "seed_checkin_2",
      date: checkInTwoDate,
      windowStart: addDaysToKey(checkInTwoDate, -7),
      windowEnd: addDaysToKey(checkInTwoDate, -1),
      daysLogged: 7,
      avgCalories: 2354,
      avgProtein: 177,
      avgFiber: 33,
      trendStart: 85.94,
      trendEnd: 85.7,
      previousTdee: 2640,
      estimatedTdee: 2620,
      previousTargets: priorTargets(2360, 180, 69, 254),
      newTargets: buildTargets(),
      applied: true,
      mode: "collaborative",
      note: "Energy expenditure holding steady. Small calorie reduction.",
    },
  ];

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    profile: {
      name: "Alex",
      sex: "male",
      age: 31,
      heightCm: 183,
      activityFactor: 1.5,
      goal: "cut",
      ratePct: -0.3,
      goalWeightKg: 80.5,
      proteinPerKg: 2.2,
      fatPerKg: 0.8,
      mode: "collaborative",
      carbCycling: {
        enabled: true,
        highDays: [3, 6],
        carbSwingPct: 18,
      },
      unitPreference: "kg",
      startedAt: startDate,
    },
    targets: buildTargets(),
    foods: SEED_FOODS,
    recipes: [
      {
        id: "seed_recipe_bowl",
        name: "Miso chicken rice bowl",
        description: "Meal-prep staple with a ginger-miso glaze.",
        ingredients: [
          { foodId: "chicken-breast", grams: 500 },
          { foodId: "jasmine-rice", grams: 450 },
          { foodId: "broccoli", grams: 300 },
          { foodId: "olive-oil", grams: 20 },
        ],
        cookedWeightG: 1120,
        prepMinutes: 10,
        cookMinutes: 25,
        servings: 3,
        steps: [
          "Cook the jasmine rice according to package directions.",
          "Season chicken with ginger, miso, and a splash of soy; sear until cooked through.",
          "Steam broccoli until bright and tender-crisp.",
          "Slice chicken, combine with rice and broccoli, and drizzle with olive oil.",
          "Portion into containers using the cooked weight.",
        ],
        createdAt: addDaysToKey(today, -12),
      },
      {
        id: "seed_recipe_oats",
        name: "Blueberry protein oats",
        description: "Fast breakfast with 38 g of protein.",
        ingredients: [
          { foodId: "oats", grams: 160 },
          { foodId: "greek-yogurt", grams: 340 },
          { foodId: "whey", grams: 60 },
          { foodId: "blueberries", grams: 160 },
          { foodId: "chia", grams: 20 },
        ],
        cookedWeightG: 620,
        prepMinutes: 5,
        cookMinutes: 5,
        servings: 2,
        steps: [
          "Cook oats with water until creamy.",
          "Stir in Greek yogurt and whey protein off the heat.",
          "Fold through blueberries and chia.",
          "Split into two bowls and serve warm or chilled.",
        ],
        createdAt: addDaysToKey(today, -18),
      },
      {
        id: "seed_recipe_power_oats",
        name: "Power oats + whey",
        description: "High-protein breakfast; adjust portions freely.",
        ingredients: [
          { foodId: "oats", grams: 80 },
          { foodId: "whey", grams: 40 },
          { foodId: "banana", grams: 118 },
          { foodId: "almonds", grams: 15 },
          { foodId: "chia", grams: 10 },
        ],
        cookedWeightG: 280,
        prepMinutes: 3,
        cookMinutes: 5,
        servings: 1,
        steps: [
          "Cook oats with water or milk until soft.",
          "Stir in whey protein once the oats are off the heat.",
          "Top with sliced banana, almonds, and chia.",
        ],
        createdAt: addDaysToKey(today, -9),
      },
      {
        id: "seed_recipe_salmon_plate",
        name: "Salmon sweet-potato plate",
        description: "Omega-3 + complex carbs; cooked-weight tracked.",
        ingredients: [
          { foodId: "salmon", grams: 150 },
          { foodId: "sweet-potato", grams: 220 },
          { foodId: "broccoli", grams: 150 },
          { foodId: "olive-oil", grams: 8 },
        ],
        cookedWeightG: 450,
        prepMinutes: 10,
        cookMinutes: 22,
        servings: 1,
        steps: [
          "Roast sweet potato cubes at 200°C until golden.",
          "Bake or pan-sear salmon until opaque in the centre.",
          "Steam broccoli until tender-crisp.",
          "Plate everything and finish with olive oil.",
        ],
        createdAt: addDaysToKey(today, -6),
      },
      {
        id: "seed_recipe_turkey_wrap",
        name: "Turkey quinoa wrap bowl",
        description: "Lean protein, fiber, potassium.",
        ingredients: [
          { foodId: "turkey-breast", grams: 170 },
          { foodId: "quinoa", grams: 180 },
          { foodId: "spinach", grams: 60 },
          { foodId: "broccoli", grams: 120 },
          { foodId: "olive-oil", grams: 6 },
        ],
        cookedWeightG: 400,
        prepMinutes: 8,
        cookMinutes: 18,
        servings: 1,
        steps: [
          "Rinse and cook quinoa until fluffy.",
          "Cook turkey breast until no longer pink; slice.",
          "Wilt spinach and steam broccoli.",
          "Combine everything and drizzle with olive oil.",
        ],
        createdAt: addDaysToKey(today, -4),
      },
      ...EXTRA_RECIPES,
      ...EXTRA_RECIPES_2,
    ],
    entries,
    weighIns,
    checkIns,
  };
}

export function createEmptyNutritionState(): AppState {
  const base = createSeedState();
  return {
    ...base,
    createdAt: new Date().toISOString(),
    profile: { ...base.profile, name: "" },
    entries: [],
    weighIns: [],
    checkIns: [],
    recipes: [],
    deleted: {},
    hasResetToZero: true,
  };
}

/**
 * Add new built-in foods/recipes to an existing local state without ever
 * overwriting a recipe the user has edited. Also backfills cooking steps for
 * seeded recipes that were saved before steps existed.
 */
export function mergeNutritionSeed(state: AppState): AppState {
  if (state.hasResetToZero) return state;
  const seed = createSeedState();
  const deleted = state.deleted ?? {};
  let changed = false;

  const foodIds = new Set(state.foods.map((food) => food.id));
  const newFoods = seed.foods.filter(
    (food) => !foodIds.has(food.id) && !deleted[`food:${food.id}`],
  );
  if (newFoods.length) changed = true;

  const recipes = state.recipes.map((recipe) => {
    const builtIn = seed.recipes.find((item) => item.id === recipe.id);
    if (!builtIn) return recipe;
    let next = recipe;
    if (!recipe.steps?.length && builtIn.steps?.length) {
      next = { ...next, steps: builtIn.steps };
    }
    if (!next.prepMinutes && builtIn.prepMinutes) {
      next = { ...next, prepMinutes: builtIn.prepMinutes };
    }
    if (!next.cookMinutes && builtIn.cookMinutes) {
      next = { ...next, cookMinutes: builtIn.cookMinutes };
    }
    if (!next.servings && builtIn.servings) {
      next = { ...next, servings: builtIn.servings };
    }
    if (next !== recipe) changed = true;
    return next;
  });

  const recipeIds = new Set(recipes.map((recipe) => recipe.id));
  const newRecipes = seed.recipes.filter(
    (recipe) => !recipeIds.has(recipe.id) && !deleted[`recipe:${recipe.id}`],
  );
  if (newRecipes.length) changed = true;

  if (!changed) return state;
  return {
    ...state,
    foods: newFoods.length ? [...state.foods, ...newFoods] : state.foods,
    recipes: newRecipes.length ? [...recipes, ...newRecipes] : recipes,
  };
}

export function totalsForSeedEntries(entries: FoodEntry[]): Nutrients {
  return roundNutrients(
    entries.reduce(
      (total, entry) => {
        total.calories += entry.nutrients.calories;
        total.protein += entry.nutrients.protein;
        total.carbs += entry.nutrients.carbs;
        total.fat += entry.nutrients.fat;
        total.fiber += entry.nutrients.fiber;
        total.sodium += entry.nutrients.sodium;
        total.potassium += entry.nutrients.potassium;
        total.iron += entry.nutrients.iron;
        total.calcium += entry.nutrients.calcium;
        total.vitaminD += entry.nutrients.vitaminD;
        return total;
      },
      {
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
      },
    ),
  );
}
