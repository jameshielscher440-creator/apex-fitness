import type { Metadata } from "next";
import { Library, Target, Trophy } from "lucide-react";
import { getExercisesPageData } from "@/lib/data";
import { PageHeader } from "@/components/ui/page-header";
import { ExerciseLibraryBrowser } from "@/components/exercise-library-browser";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Exercise library",
};

export default async function ExercisesPage() {
  const { exercises, counts } = await getExercisesPageData();
  const customCount = exercises.filter((exercise) => exercise.isCustom).length;
  const bestCount = exercises.filter((exercise) => exercise.bestE1rm > 0).length;

  return (
    <div>
      <PageHeader
        eyebrow="Movement library"
        title="Exercise library"
        description="Every exercise is categorized by primary muscle with execution cues, equipment, and your personal best e1RM. Use it as a reference or a swap menu while editing sessions."
      />

      <div className="mb-5 grid grid-cols-3 gap-3">
        {[
          {
            label: "Movements",
            value: exercises.length,
            icon: Library,
            detail: `${customCount} custom`,
          },
          {
            label: "Tracked lifts",
            value: bestCount,
            icon: Target,
            detail: "with working sets",
          },
          {
            label: "Muscle groups",
            value: 9,
            icon: Trophy,
            detail: "full-body coverage",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5"
          >
            <div className="flex items-center justify-between gap-1">
              <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
                {stat.label}
              </p>
              <stat.icon className="h-3.5 w-3.5 text-white/20" />
            </div>
            <p className="mt-2 font-mono text-xl font-semibold tracking-tight text-ink tabular-nums">
              {stat.value}
            </p>
            <p className="mt-0.5 text-[10px] text-faint">{stat.detail}</p>
          </div>
        ))}
      </div>

      <ExerciseLibraryBrowser exercises={exercises} counts={counts} />
    </div>
  );
}
