"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useApp } from "./app-provider";
import { uid } from "@/lib/nutrition/format";
import type { Food } from "@/lib/nutrition/types";

const CATEGORIES = ["Protein", "Grains & Starches", "Produce", "Dairy & Eggs", "Fats & Nuts", "Pantry & Supplements"];

export function CustomFoodSheet() {
  const { addFood, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🍽️");
  const [category, setCategory] = useState("Protein");
  const [servingLabel, setServingLabel] = useState("1 serving");
  const [servingGrams, setServingGrams] = useState(100);
  const [cal, setCal] = useState(0);
  const [p, setP] = useState(0);
  const [c, setC] = useState(0);
  const [f, setF] = useState(0);
  const [fiber, setFiber] = useState(0);

  function save() {
    if (!name.trim()) { toast("Name required", "error"); return; }
    const grams = Math.max(1, servingGrams || 100);
    const factor = 100 / grams;
    const food: Food = {
      id: `custom-${uid("food").replace("uid_", "")}`,
      name: name.trim(),
      category,
      servingLabel: servingLabel.trim() || "1 serving",
      servingGrams: grams,
      nutrientsPer100g: {
        calories: Math.round(cal * factor),
        protein: Math.round(p * factor * 10) / 10,
        carbs: Math.round(c * factor * 10) / 10,
        fat: Math.round(f * factor * 10) / 10,
        fiber: Math.round(fiber * factor * 10) / 10,
        sodium: 0,
        potassium: 0,
        iron: 0,
        calcium: 0,
        vitaminD: 0,
      },
      aliases: [name.trim().toLowerCase()],
      emoji: emoji || "🍽️",
    };
    addFood(food);
    toast("Custom food saved", "success");
    setOpen(false);
    setName(""); setCal(0); setP(0); setC(0); setF(0); setFiber(0);
  }

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} className="btn-secondary h-10 text-xs">
        <Plus className="h-3.5 w-3.5" /> Custom food
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="max-h-[92dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-edge-strong bg-[#15181f] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Food library</p>
                <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-ink">Create custom food</h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-5 space-y-3">
              <div className="grid grid-cols-[60px_1fr] gap-3">
                <div>
                  <label className="eyebrow mb-1.5 block">Emoji</label>
                  <input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="field h-9 text-center" maxLength={4} />
                </div>
                <div>
                  <label className="eyebrow mb-1.5 block">Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="field h-9" maxLength={80} />
                </div>
              </div>
              <div>
                <label className="eyebrow mb-1.5 block">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="field h-9 appearance-none">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="eyebrow mb-1.5 block">Serving label</label>
                  <input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} className="field h-9" maxLength={40} />
                </div>
                <div>
                  <label className="eyebrow mb-1.5 block">Serving grams</label>
                  <input type="number" value={servingGrams} onChange={(e) => setServingGrams(Number(e.target.value) || 100)} className="field h-9" />
                </div>
              </div>
              <p className="eyebrow">Macros per serving</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {[
                  ["Calories", cal, setCal],
                  ["Protein", p, setP],
                  ["Carbs", c, setC],
                  ["Fat", f, setF],
                  ["Fiber", fiber, setFiber],
                ].map(([label, value, setter]) => (
                  <div key={label as string}>
                    <label className="mb-1 block text-[9px] text-faint">{label as string}</label>
                    <input type="number" value={value as number} onChange={(e) => (setter as (n: number) => void)(Number(e.target.value) || 0)} className="field h-8 min-w-0 text-[11px]" />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary h-10 flex-1 text-xs">Cancel</button>
              <button type="button" onClick={save} className="btn-primary h-10 flex-1 text-xs">Save food</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
