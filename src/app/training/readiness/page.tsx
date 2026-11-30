import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { getRecentReadiness } from "@/app/actions";
import { ReadinessCheckInForm } from "@/components/readiness-check-in";
import { formatDateShort } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Readiness & Recovery" };

export default async function Page() {
  const recent = await getRecentReadiness(7);
  return (
    <div>
      <PageHeader eyebrow="Recovery" title="Readiness check-in" description="Sleep, soreness, energy, stress, steps. Actionable notes; no shame." />
      <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
        <ReadinessCheckInForm />
        <section className="card p-5 sm:p-6">
          <p className="eyebrow mb-3">Recent check-ins</p>
          {recent.length === 0 ? <p className="text-[11px] text-faint">No check-ins yet.</p> : (
            <div className="space-y-2">
              {recent.map((r) => (
                <div key={r.id} className="rounded-xl border border-white/[0.055] bg-white/[0.015] p-3">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted">{formatDateShort(r.date)}</p>
                    <p className="font-mono text-[9px] text-faint">{r.sleepHours}h sleep</p>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                    {[
                      { label: "Sleep", value: r.sleepQuality },
                      { label: "Soreness", value: r.soreness },
                      { label: "Energy", value: r.energy },
                      { label: "Stress", value: r.stress },
                    ].map((x) => (
                      <div key={x.label}>
                        <p className="font-mono text-[8px] uppercase tracking-wider text-faint">{x.label}</p>
                        <p className="font-mono text-[12px] font-medium tabular-nums text-ink">{x.value}/5</p>
                      </div>
                    ))}
                  </div>
                  {r.notes ? <p className="mt-2 text-[10.5px] text-muted">{r.notes}</p> : null}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
