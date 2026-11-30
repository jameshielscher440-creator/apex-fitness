"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, Target } from "lucide-react";
import { generateFocusProgram } from "@/app/actions";
import { toast } from "@/components/toast";
import { MUSCLE_GROUPS } from "@/lib/constants";
import { loadFocusProfile, saveFocusProfile, type EquipmentKind, type SessionMinutes } from "@/lib/focus";

const MUSCLES = MUSCLE_GROUPS;

export function FocusWizard() {
  const router = useRouter();
  const [profile, setProfile] = useState(loadFocusProfile());
  const [priority, setPriority] = useState<string[]>(profile.priorityMuscles);
  const [maintain, setMaintain] = useState<string[]>(profile.maintainMuscles);
  const [days, setDays] = useState(profile.trainingDays);
  const [minutes, setMinutes] = useState<SessionMinutes>(profile.sessionMinutes);
  const [equipment, setEquipment] = useState<EquipmentKind>(profile.equipment);
  const [bonus, setBonus] = useState(profile.focusBonusSets);
  const [saving, setSaving] = useState(false);

  function toggle(list: string[], value: string, setter: (v: string[]) => void, max = 99) {
    if (list.includes(value)) setter(list.filter((x) => x !== value));
    else if (list.length < max) setter([...list, value]);
  }

  async function generate() {
    if (priority.length === 0) {
      toast("Choose at least one priority muscle.", "error");
      return;
    }
    setSaving(true);
    const next = { ...profile, priorityMuscles: priority, maintainMuscles: maintain, trainingDays: days, sessionMinutes: minutes, equipment, focusBonusSets: bonus };
    saveFocusProfile(next);
    setProfile(next);
    try {
      const result = await generateFocusProgram({
        priorityMuscles: priority,
        trainingDays: days,
        sessionMinutes: minutes,
        equipment,
        focusBonusSets: bonus,
      });
      if (!result.ok) {
        toast(result.error, "error");
        setSaving(false);
        return;
      }
      toast("Focus split generated", "success");
      router.push("/programs");
      router.refresh();
    } catch {
      toast("Could not generate split.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Target className="h-4 w-4" /></span>
          <div>
            <p className="eyebrow">Focus muscles</p>
            <h3 className="mt-0.5 text-[13px] font-semibold text-ink">Prioritize 1–3 muscles</h3>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {MUSCLES.map((muscle) => {
            const isPriority = priority.includes(muscle);
            const isMaintain = maintain.includes(muscle);
            return (
              <button
                key={muscle}
                type="button"
                onClick={() => {
                  if (isPriority) {
                    setPriority(priority.filter((x) => x !== muscle));
                    if (!maintain.includes(muscle)) setMaintain([...maintain, muscle]);
                  } else if (isMaintain) {
                    setMaintain(maintain.filter((x) => x !== muscle));
                  } else if (priority.length < 3) {
                    setPriority([...priority, muscle]);
                  } else {
                    toast("Max 3 priority muscles.", "error");
                  }
                }}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                  isPriority
                    ? "border-accent/40 bg-accent/[0.12] text-accent"
                    : isMaintain
                      ? "border-white/[0.07] bg-white/[0.02] text-faint"
                      : "border-white/[0.07] bg-white/[0.02] text-muted hover:border-white/20 hover:text-ink"
                }`}
              >
                {muscle} {isPriority ? "★" : isMaintain ? "maintain" : ""}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[10px] text-faint">Tap to cycle: priority → maintain → neutral. Priority muscles get +{bonus} sets/week and are placed early.</p>
      </section>

      <section className="card p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="eyebrow mb-2">Training days</p>
            <div className="flex flex-wrap gap-1.5">
              {[2, 3, 4, 5, 6].map((d) => (
                <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${days === d ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>{d} days</button>
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow mb-2">Session time</p>
            <div className="flex flex-wrap gap-1.5">
              {([30, 45, 60, 75, 90] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMinutes(m)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${minutes === m ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>{m} min</button>
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow mb-2">Equipment</p>
            <div className="flex flex-wrap gap-1.5">
              {(["commercial", "home", "bodyweight"] as const).map((e) => (
                <button key={e} type="button" onClick={() => setEquipment(e)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium capitalize ${equipment === e ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>{e}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="eyebrow mb-2">Focus set bonus</p>
            <div className="flex gap-1.5">
              {[2, 3, 4].map((b) => (
                <button key={b} type="button" onClick={() => setBonus(b)} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${bonus === b ? "border-accent/40 bg-accent/[0.12] text-accent" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>+{b} sets</button>
              ))}
            </div>
          </div>
          <div>
            <p className="eyebrow mb-2">Express mode</p>
            <button type="button" onClick={() => setProfile((p) => ({ ...p, expressMode: !p.expressMode }))} className={`rounded-lg border px-3 py-1.5 text-[11px] font-medium ${profile.expressMode ? "border-amber-300/40 bg-amber-300/[0.12] text-amber-200" : "border-white/[0.07] bg-white/[0.02] text-muted"}`}>
              {profile.expressMode ? "On" : "Off"} — trim accessories when short
            </button>
          </div>
        </div>
      </section>

      <button type="button" onClick={generate} disabled={saving} className="btn-primary h-11 w-full text-sm">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        Generate focus split
      </button>
    </div>
  );
}
