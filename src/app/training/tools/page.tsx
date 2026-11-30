import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { PlateCalculator } from "@/components/plate-calculator";
import { OneRmCalculator } from "@/components/one-rm-calculator";
import { RestTimerTool } from "@/components/rest-timer-tool";
import { MacroRemaining } from "@/components/nutrition/macro-remaining";
import { BackupRestore } from "@/components/backup-restore";

export const metadata: Metadata = { title: "Tools & Calculators" };

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Utilities" title="Calculators" description="Plate loading, 1RM estimates, and warm-up planning. All local, no sync." />
      <div className="grid gap-4 xl:grid-cols-2">
        <RestTimerTool />
        <PlateCalculator />
        <OneRmCalculator />
        <MacroRemaining />
        <BackupRestore />
      </div>
    </div>
  );
}
