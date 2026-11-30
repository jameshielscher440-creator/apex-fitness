"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock3, Sparkles } from "lucide-react";
import { useApp } from "./app-provider";
import { Button, Field, Modal, Segmented } from "./ui";
import { MEAL_META } from "@/lib/nutrition/nutrition";
import { MEAL_SLOTS } from "@/lib/nutrition/constants";
import { formatDate } from "@/lib/nutrition/dates";
import { formatNumber } from "@/lib/nutrition/format";
import type { MealSlot } from "@/lib/nutrition/types";

const MEAL_OPTIONS = MEAL_SLOTS.map((meal) => ({
  value: meal,
  label: MEAL_META[meal].label,
}));

export function QuickAddSheet({
  open,
  onClose,
  defaultMeal = "snacks",
}: {
  open: boolean;
  onClose: () => void;
  defaultMeal?: MealSlot;
}) {
  const { quickAdd, selectedDate, toast } = useApp();
  const [name, setName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [meal, setMeal] = useState<MealSlot>(defaultMeal);
  const [time, setTime] = useState(MEAL_META[defaultMeal].defaultTime);

  useEffect(() => {
    if (!open) return;
    setName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setFiber("");
    setMeal(defaultMeal);
    setTime(MEAL_META[defaultMeal].defaultTime);
  }, [open, defaultMeal]);

  const macroCalories = useMemo(() => {
    return (
      Math.max(0, Number(protein) || 0) * 4 +
      Math.max(0, Number(carbs) || 0) * 4 +
      Math.max(0, Number(fat) || 0) * 9
    );
  }, [protein, carbs, fat]);

  const effectiveCalories = Number(calories) > 0 ? Number(calories) : macroCalories;
  const canSubmit = effectiveCalories > 0;

  function submit() {
    if (!canSubmit) return;
    quickAdd({
      date: selectedDate,
      meal,
      time,
      name: name.trim() || "Quick add",
      calories: effectiveCalories,
      protein: Math.max(0, Number(protein) || 0),
      carbs: Math.max(0, Number(carbs) || 0),
      fat: Math.max(0, Number(fat) || 0),
      fiber: Math.max(0, Number(fiber) || 0),
    });
    toast(
      "Quick add logged",
      `${formatNumber(effectiveCalories)} kcal added to ${MEAL_META[meal].label.toLowerCase()}`,
    );
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick add"
      subtitle={`Log raw macros straight to ${formatDate(selectedDate, "EEEE, MMM d")}.`}
      size="md"
      footer={
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-1.5 text-[11px] text-zinc-600 sm:flex">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            No food item needed
          </div>
          <Button className="ml-auto w-full sm:w-auto" size="lg" onClick={submit} disabled={!canSubmit}>
            Log {formatNumber(effectiveCalories)} kcal
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Calories" hint={macroCalories > 0 ? `${formatNumber(macroCalories)} from macros` : "kcal"}>
            <input
              value={calories}
              onChange={(event) => setCalories(event.target.value)}
              type="number"
              min="0"
              step="1"
              placeholder={macroCalories > 0 ? String(formatNumber(macroCalories)) : "0"}
              className="input input-no-spinner h-12 font-mono text-lg tabular"
              autoFocus
            />
          </Field>
          <Field label="Name" hint="optional">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              type="text"
              placeholder="Restaurant meal"
              maxLength={60}
              className="input h-12"
            />
          </Field>
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.018] p-3.5">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
            Macros
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Protein" hint="g">
              <input
                value={protein}
                onChange={(event) => setProtein(event.target.value)}
                type="number"
                min="0"
                step="0.1"
                placeholder="0"
                className="input input-no-spinner font-mono tabular"
              />
            </Field>
            <Field label="Carbs" hint="g">
              <input
                value={carbs}
                onChange={(event) => setCarbs(event.target.value)}
                type="number"
                min="0"
                step="0.1"
                placeholder="0"
                className="input input-no-spinner font-mono tabular"
              />
            </Field>
            <Field label="Fat" hint="g">
              <input
                value={fat}
                onChange={(event) => setFat(event.target.value)}
                type="number"
                min="0"
                step="0.1"
                placeholder="0"
                className="input input-no-spinner font-mono tabular"
              />
            </Field>
            <Field label="Fiber" hint="optional">
              <input
                value={fiber}
                onChange={(event) => setFiber(event.target.value)}
                type="number"
                min="0"
                step="0.1"
                placeholder="0"
                className="input input-no-spinner font-mono tabular"
              />
            </Field>
          </div>
          {calories && macroCalories > 0 && Math.abs(Number(calories) - macroCalories) > 35 ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-amber-300/10 bg-amber-300/[0.045] px-2.5 py-2">
              <p className="text-[10px] text-amber-100/60">
                Your macro total is {formatNumber(macroCalories)} kcal. The calorie field takes priority.
              </p>
              <button
                type="button"
                onClick={() => setCalories(String(Math.round(macroCalories)))}
                className="shrink-0 text-[10px] font-medium text-amber-200/80 hover:text-amber-100"
              >
                Use macros
              </button>
            </div>
          ) : null}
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
              />
            </div>
          </Field>
        </div>
      </div>
    </Modal>
  );
}
