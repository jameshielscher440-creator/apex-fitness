import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { StudyCard } from "@/components/study-card";

export const metadata: Metadata = { title: "Training Science" };

const cards = [
  { title: "Mechanical tension & proximity to failure", body: "High mechanical tension drives growth across a broad load/rep spectrum when sets are taken close to failure—commonly ~0–3 RIR (RPE ~7–10).", context: "Resistance-training hypertrophy studies comparing load/rep/effort; populations vary.", nuance: "Avoid sloppy failure; fatigue cost differs by exercise.", apply: ["Take most hard sets to ~1–3 RIR.", "Prioritize controlled eccentric + clean concentric.", "Use compounds for tension, isolations for local stimulus."], related: ["Volume & Strength", "Weekly sets MEV/MAV/MRV", "Warm-up ramp"] },
  { title: "Rep ranges & exercise selection", body: "Broad rep ranges (~5–30) can build muscle when effort is high; heavier compounds often ~5–10, isolations ~8–20+.", context: "Load/rep comparison studies.", nuance: "Joint comfort and adherence matter.", apply: ["Heavy compounds ~5–8.", "Isolations ~10–15.", "Swap for joint-friendly variant."], related: ["Exercise library", "Smart swaps", "1RM estimator"] },
  { title: "Weekly volume & diminishing returns", body: "Volume is a key driver with diminishing returns; track MEV/MAV/MRV and deload when fatigue accumulates.", context: "Weekly hard-set meta-analyses; individual recovery varies.", nuance: "Junk volume hurts recovery.", apply: ["Track weekly hard sets per muscle.", "Priority muscles +2 sets.", "Deload 1 week."], related: ["Volume & Strength", "MEV/MAV/MRV", "Readiness"] },
  { title: "Rest intervals & recovery", body: "Adequate rest preserves rep quality and tension; 2–3 min compounds, 60–120s isolations.", context: "Rest-interval studies on output.", nuance: "Also sleep/stress.", apply: ["Rest timer.", "Sleep + readiness.", "Don't rush heavy sets."], related: ["Rest timer", "Readiness", "RPE/RIR"] },
];

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Evidence" title="Hypertrophy science" description="Clickable study cards with deep-dive context and application." />
      <div className="grid gap-4 md:grid-cols-2">{cards.map((c) => <StudyCard key={c.title} data={c} />)}</div>
    </div>
  );
}
