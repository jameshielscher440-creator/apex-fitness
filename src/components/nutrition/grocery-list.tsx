"use client";

import { useState } from "react";
import { Check, ShoppingCart } from "lucide-react";
import { useApp } from "./app-provider";

export function GroceryList() {
  const { state } = useApp();
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const items = new Map<string, number>();
  for (const recipe of state.recipes) {
    for (const ing of recipe.ingredients) {
      const food = state.foods.find((f) => f.id === ing.foodId);
      const name = food?.name ?? ing.foodId;
      items.set(name, (items.get(name) ?? 0) + ing.grams);
    }
  }
  const list = [...items.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><ShoppingCart className="h-4 w-4" /></span><div><p className="eyebrow">Grocery / shopping list</p><h3 className="mt-0.5 text-[13px] font-semibold text-ink">From saved recipes</h3></div></div>
      {list.length === 0 ? <p className="text-[11px] text-faint">Add recipes to generate a shopping list.</p> : (
        <ul className="space-y-1.5">{list.map(([name, grams]) => (
          <li key={name} className="flex items-center justify-between rounded-lg border border-white/[0.055] bg-white/[0.015] px-2.5 py-2">
            <button type="button" onClick={() => setChecked((c) => ({ ...c, [name]: !c[name] }))} className="flex items-center gap-2 text-left">
              <span className={`grid h-4 w-4 place-items-center rounded border ${checked[name] ? "border-emerald-400/40 bg-emerald-400/[0.1] text-emerald-300" : "border-white/[0.1]"}`}>{checked[name] ? <Check className="h-3 w-3" /> : null}</span>
              <span className={`text-[11px] ${checked[name] ? "text-faint line-through" : "text-ink"}`}>{name}</span>
            </button>
            <span className="font-mono text-[10px] text-faint">{Math.round(grams)}g</span>
          </li>
        ))}</ul>
      )}
    </div>
  );
}
