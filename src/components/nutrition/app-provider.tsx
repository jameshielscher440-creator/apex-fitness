"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, Sparkles, X } from "lucide-react";
import { createSeedState, mergeNutritionSeed } from "@/lib/nutrition/seed";
import { copyEntriesToDate, createQuickEntry } from "@/lib/nutrition/nutrition";
import { uid } from "@/lib/nutrition/format";
import { todayKey } from "@/lib/nutrition/dates";
import { idbGet, idbSet } from "@/lib/idb";
import { queuePush } from "@/lib/sync-engine";
import type {
  AppState,
  CheckInPreview,
  CoachingMode,
  Food,
  FoodEntry,
  MealSlot,
  Profile,
  Recipe,
  Targets,
} from "@/lib/nutrition/types";

const STORAGE_KEY = "trendline.state.v1";

interface ToastItem {
  id: string;
  title: string;
  detail?: string;
}

interface QuickAddInput {
  date: string;
  meal: MealSlot;
  name: string;
  time?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

interface AppContextValue {
  state: AppState;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  addEntry: (entry: Omit<FoodEntry, "id">) => void;
  deleteEntry: (id: string) => void;
  lastDeletedEntry: FoodEntry | null;
  undoDeleteEntry: () => void;
  clearLastDeletedEntry: () => void;
  quickAdd: (input: QuickAddInput) => void;
  copyMeal: (sourceDate: string, meal: MealSlot, targetDate: string) => number;
  copyDay: (sourceDate: string, targetDate: string) => number;
  addFood: (food: Food) => void;
  saveWeighIn: (date: string, weightKg: number) => void;
  saveProfileAndTargets: (profile: Profile, targets: Targets) => void;
  saveRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  completeCheckIn: (
    preview: CheckInPreview,
    applyTargets: boolean,
    note: string,
    mode: CoachingMode,
  ) => void;
  resetDemo: () => void;
  toast: (title: string, detail?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readPersistedState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || parsed.version !== 1 || !parsed.profile || !parsed.foods?.length) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastDeletedEntry, setLastDeletedEntry] = useState<FoodEntry | null>(null);
  const booted = useRef(false);
  const hydrated = useRef(false);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    let active = true;
    (async () => {
      const cached = await idbGet<AppState>("trendline.state.v1");
      const persisted = readPersistedState();
      const source = persisted ?? cached;
      if (!active) return;
      const base = source ?? createSeedState();
      const merged = mergeNutritionSeed(base);
      setState(merged);
      idbSet("trendline.state.v1", merged).catch(() => {});
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const apply = (next: AppState | null | undefined) => {
      if (!next || next.version !== 1 || !next.profile) return;
      setState(mergeNutritionSeed(next));
    };
    const onMerged = (event: Event) => {
      const detail = (event as CustomEvent<{ state?: AppState }>).detail;
      if (detail?.state) apply(detail.state);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        apply(JSON.parse(event.newValue) as AppState);
      } catch {
        // ignore corrupt cross-tab payload
      }
    };
    window.addEventListener("apex:nutrition-merged", onMerged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("apex:nutrition-merged", onMerged);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // State remains usable in memory if storage is unavailable.
    }
    idbSet("trendline.state.v1", state).catch(() => {});
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    queuePush("nutrition");
  }, [state]);

  const removeToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (title: string, detail?: string) => {
      const id = uid("toast");
      setToasts((current) => [...current.slice(-2), { id, title, detail }]);
      window.setTimeout(() => removeToast(id), 3600);
    },
    [removeToast],
  );

  const addEntry = useCallback((entry: Omit<FoodEntry, "id">) => {
    setState((current) =>
      current
        ? { ...current, entries: [...current.entries, { ...entry, id: uid("entry") }] }
        : current,
    );
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setState((current) => {
      if (!current) return current;
      const entry = current.entries.find((item) => item.id === id) ?? null;
      if (entry) setLastDeletedEntry(entry);
      return {
        ...current,
        entries: current.entries.filter((item) => item.id !== id),
        deleted: { ...(current.deleted ?? {}), [`entry:${id}`]: new Date().toISOString() },
      };
    });
  }, []);

  const undoDeleteEntry = useCallback(() => {
    if (!lastDeletedEntry) return;
    setState((current) => {
      if (!current) return current;
      const deleted = { ...(current.deleted ?? {}) };
      delete deleted[`entry:${lastDeletedEntry.id}`];
      if (current.entries.some((item) => item.id === lastDeletedEntry.id)) {
        return { ...current, deleted };
      }
      return { ...current, entries: [...current.entries, lastDeletedEntry], deleted };
    });
    setLastDeletedEntry(null);
  }, [lastDeletedEntry]);

  const clearLastDeletedEntry = useCallback(() => setLastDeletedEntry(null), []);

  const quickAdd = useCallback((input: QuickAddInput) => {
    const entry = createQuickEntry({
      ...input,
      time: input.time ?? "12:00",
    });
    setState((current) =>
      current ? { ...current, entries: [...current.entries, entry] } : current,
    );
  }, []);

  const copyMeal = useCallback(
    (sourceDate: string, meal: MealSlot, targetDate: string) => {
      if (!state) return 0;
      const copies = copyEntriesToDate(state.entries, sourceDate, targetDate, meal);
      if (copies.length > 0) {
        setState((current) =>
          current ? { ...current, entries: [...current.entries, ...copies] } : current,
        );
      }
      return copies.length;
    },
    [state],
  );

  const copyDay = useCallback(
    (sourceDate: string, targetDate: string) => {
      if (!state) return 0;
      const copies = copyEntriesToDate(state.entries, sourceDate, targetDate);
      if (copies.length > 0) {
        setState((current) =>
          current ? { ...current, entries: [...current.entries, ...copies] } : current,
        );
      }
      return copies.length;
    },
    [state],
  );

  const addFood = useCallback(
    (food: Food) => {
      setState((current) =>
        current && !current.foods.some((item) => item.id === food.id)
          ? { ...current, foods: [...current.foods, food] }
          : current,
      );
    },
    [],
  );

  const saveWeighIn = useCallback((date: string, weightKg: number) => {
    setState((current) => {
      if (!current) return current;
      const stamp = new Date().toISOString();
      const existing = current.weighIns.find((weighIn) => weighIn.date === date);
      const weighIns = existing
        ? current.weighIns.map((weighIn) =>
            weighIn.date === date ? { ...weighIn, weightKg, updatedAt: stamp } : weighIn,
          )
        : [...current.weighIns, { id: uid("weight"), date, weightKg, updatedAt: stamp }];
      return { ...current, weighIns };
    });
  }, []);

  const saveProfileAndTargets = useCallback((profile: Profile, targets: Targets) => {
    setState((current) => (current ? { ...current, profile, targets } : current));
  }, []);

  const saveRecipe = useCallback((recipe: Recipe) => {
    setState((current) => {
      if (!current) return current;
      const stamped = { ...recipe, updatedAt: new Date().toISOString() };
      const exists = current.recipes.some((item) => item.id === recipe.id);
      return {
        ...current,
        recipes: exists
          ? current.recipes.map((item) => (item.id === recipe.id ? stamped : item))
          : [...current.recipes, stamped],
      };
    });
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    setState((current) =>
      current
        ? {
            ...current,
            recipes: current.recipes.filter((recipe) => recipe.id !== id),
            deleted: { ...(current.deleted ?? {}), [`recipe:${id}`]: new Date().toISOString() },
          }
        : current,
    );
  }, []);

  const completeCheckIn = useCallback(
    (preview: CheckInPreview, applyTargets: boolean, note: string, mode: CoachingMode) => {
      setState((current) => {
        if (!current) return current;
        const applied = applyTargets && current.profile.mode !== "manual";
        const checkIn = {
          id: uid("checkin"),
          date: todayKey(),
          windowStart: preview.windowStart,
          windowEnd: preview.windowEnd,
          daysLogged: preview.daysLogged,
          avgCalories: preview.avgCalories,
          avgProtein: preview.avgProtein,
          avgFiber: preview.avgFiber,
          trendStart: preview.trendStart,
          trendEnd: preview.trendEnd,
          previousTdee: preview.previousTdee,
          estimatedTdee: preview.estimatedTdee,
          previousTargets: current.targets,
          newTargets: applied ? preview.recommendedTargets : current.targets,
          applied,
          mode,
          note,
        };
        return {
          ...current,
          targets: applied ? preview.recommendedTargets : current.targets,
          checkIns: [...current.checkIns, checkIn],
        };
      });
    },
    [],
  );

  const resetDemo = useCallback(() => {
    setState(createSeedState());
    setSelectedDate(todayKey());
  }, []);

  const context = useMemo<AppContextValue | null>(() => {
    if (!state) return null;
    return {
      state,
      selectedDate,
      setSelectedDate,
      addEntry,
      deleteEntry,
      lastDeletedEntry,
      undoDeleteEntry,
      clearLastDeletedEntry,
      quickAdd,
      copyMeal,
      copyDay,
      addFood,
      saveWeighIn,
      saveProfileAndTargets,
      saveRecipe,
      deleteRecipe,
      completeCheckIn,
      resetDemo,
      toast,
    };
  }, [
    state,
    selectedDate,
    addEntry,
    deleteEntry,
    lastDeletedEntry,
    undoDeleteEntry,
    clearLastDeletedEntry,
    quickAdd,
    copyMeal,
    copyDay,
    addFood,
    saveWeighIn,
    saveProfileAndTargets,
    saveRecipe,
    deleteRecipe,
    completeCheckIn,
    resetDemo,
    toast,
  ]);

  if (!context) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d0f12]">
        <div className="flex flex-col items-center gap-5">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-400/10">
            <Sparkles className="h-6 w-6 animate-pulse text-violet-300" />
            <span className="absolute inset-0 animate-ping rounded-2xl border border-violet-400/10" />
          </div>
          <div className="space-y-2 text-center">
            <p className="font-medium text-zinc-200">Reading your trend</p>
            <p className="text-xs text-zinc-500">Loading your nutrition journal…</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AppContext.Provider value={context}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-8"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            className="toast-enter pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-white/10 bg-[#1b1f27]/95 p-3.5 shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400/12 text-emerald-300">
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-zinc-100">{item.title}</p>
              {item.detail ? (
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{item.detail}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="rounded-md p-1 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider");
  }
  return context;
}
