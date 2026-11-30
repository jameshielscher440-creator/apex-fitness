import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { StudyCard } from "@/components/study-card";

export const metadata: Metadata = { title: "Nutrition Science" };

const cards = [
  { title: "Protein dose & distribution", body: "~1.6–2.2 g/kg/day practical sweet spot; higher end during aggressive cuts; total leads; even distribution supports MPS.", context: "Resistance-training protein studies.", nuance: "Individual needs vary; quality foods.", apply: ["Protein every meal.", "Cut → higher end.", "Protein-rich recipe matching."], related: ["Macro hit-remaining", "Smart meal improver", "Recipes"] },
  { title: "Energy balance & trend weight", body: "Multi-week trends beat single-day scale fluctuations (water, glycogen, sodium, digestion).", context: "Energy balance + trend weight.", nuance: "Weigh consistently.", apply: ["Trend weight EMA.", "Adaptive TDEE weekly check-in.", "Don't react to one spike."], related: ["Trend & Energy", "Weekly check-in", "Adaptive TDEE"] },
  { title: "Fiber, micros & food quality", body: "Whole foods, fiber, iron, potassium, calcium, vitamin D support satiety, metabolic health, performance.", context: "Fiber/micronutrient guidance.", nuance: "Context matters.", apply: ["Fiber target.", "Micro tracker.", "Whole-food swaps."], related: ["Micros", "Top contributors", "Recipes"] },
  { title: "Supplements & timing", body: "Creatine monohydrate supports strength/high-intensity; hydration/electrolytes; pre/post-workout nutrition matters when fasted or long gaps.", context: "Supplement evidence.", nuance: "Not a replacement for diet.", apply: ["Creatine.", "Electrolytes.", "Carbs/protein around training if needed."], related: ["Meal timing", "Recipes", "Training day adjustments"] },
];

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Evidence" title="Nutrition science" description="Clickable study cards with deep-dive context and application." />
      <div className="grid gap-4 md:grid-cols-2">{cards.map((c) => <StudyCard key={c.title} data={c} />)}</div>
    </div>
  );
}
