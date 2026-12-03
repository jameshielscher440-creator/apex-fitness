"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { AccountSyncCard } from "@/components/account-sync-card";
import { useSettings, useTheme } from "@/components/theme-provider";
import { useApex } from "@/components/apex-provider";
import {
  DEFAULT_PLATES,
  type AccentColor,
  type Density,
  type EffortScale,
  type EnergyUnit,
  type GoalMode,
  type MacroPreset,
  type MeasurementUnit,
  type ThemeMode,
  type WeightUnit,
  type WarmupProtocol,
  type GymProfile,
} from "@/lib/settings";

const ACCENTS: AccentColor[] = ["cyan", "emerald", "amber", "violet", "monochrome"];
const DENSITIES: Density[] = ["comfortable", "compact"];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
      {description ? <p className="mt-1 text-[11.5px] leading-relaxed text-faint">{description}</p> : null}
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-3 first:border-0 first:pt-0">
      <span className="text-[12.5px] text-muted">{label}</span>
      <div className="flex items-center gap-1.5">{children}</div>
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition",
        active
          ? "border-accent/40 bg-accent/[0.1] text-accent-soft"
          : "border-edge bg-white/[0.02] text-faint hover:text-ink hover:border-edge-strong",
      )}
    >
      {children}
    </button>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "relative h-5 w-9 rounded-full border transition",
        on ? "border-accent/40 bg-accent/30" : "border-edge bg-white/[0.04]",
      )}
    >
      <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-ink transition", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export default function Page() {
  const { settings, update } = useSettings();
  const { mode, setMode, accent, setAccent } = useTheme();

  const [plateDraft, setPlateDraft] = useState("");

  function addPlate() {
    const n = Number(plateDraft);
    if (!Number.isFinite(n) || n <= 0) return;
    const next = Array.from(new Set([...settings.plates, n])).sort((a, b) => b - a);
    update({ plates: next });
    setPlateDraft("");
  }

  function addGym() {
    const id = `gym-${Date.now().toString(36)}`;
    const gym: GymProfile = {
      id,
      name: `Gym ${settings.gymProfiles.length + 1}`,
      barWeightKg: settings.barWeightKg,
      plates: settings.plates,
      equipment: ["barbell", "dumbbell", "machine", "cable", "bodyweight"],
    };
    update({ gymProfiles: [...settings.gymProfiles, gym], activeGymProfileId: id });
  }

  function updateGym(id: string, patch: Partial<GymProfile>) {
    update({ gymProfiles: settings.gymProfiles.map((g) => (g.id === id ? { ...g, ...patch } : g)) });
  }

  function removeGym(id: string) {
    const next = settings.gymProfiles.filter((g) => g.id !== id);
    update({
      gymProfiles: next,
      activeGymProfileId: settings.activeGymProfileId === id ? next[0]?.id ?? "main" : settings.activeGymProfileId,
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        eyebrow="Local + optional cloud"
        title="Settings"
        description="Every preference saves on this device and syncs to your private Supabase row when signed in. No API keys are committed to Git."
      />

      <Section title="Appearance & Display">
        <Row label="Theme">
          {(["dark", "light", "system"] as ThemeMode[]).map((m) => (
            <Pill key={m} active={mode === m} onClick={() => setMode(m)}>
              {m === "system" ? "System" : m === "light" ? "Light" : "Dark"}
            </Pill>
          ))}
        </Row>
        <Row label="Accent color">
          {ACCENTS.map((a) => (
            <Pill key={a} active={accent === a} onClick={() => setAccent(a)}>
              {a}
            </Pill>
          ))}
        </Row>
        <Row label="Density">
          {DENSITIES.map((d) => (
            <Pill key={d} active={settings.density === d} onClick={() => update({ density: d })}>
              {d === "compact" ? "Compact" : "Comfortable"}
            </Pill>
          ))}
        </Row>
        <Row label="Keep screen awake">
          <Toggle on={settings.wakeLock} onChange={(v) => update({ wakeLock: v })} label="Keep screen awake" />
        </Row>
        <Row label="Thumb keypad on touch">
          <Toggle on={settings.keypad} onChange={(v) => update({ keypad: v })} label="Thumb keypad" />
        </Row>
      </Section>

      <Section title="Units, Barbells & Gym Profiles">
        <Row label="Weight unit">
          {(["kg", "lb"] as WeightUnit[]).map((u) => (
            <Pill key={u} active={settings.weightUnit === u} onClick={() => update({ weightUnit: u })}>{u}</Pill>
          ))}
        </Row>
        <Row label="Measurement unit">
          {(["cm", "in"] as MeasurementUnit[]).map((u) => (
            <Pill key={u} active={settings.measurementUnit === u} onClick={() => update({ measurementUnit: u })}>{u}</Pill>
          ))}
        </Row>
        <Row label="Energy unit">
          {(["kcal", "kJ"] as EnergyUnit[]).map((u) => (
            <Pill key={u} active={settings.energyUnit === u} onClick={() => update({ energyUnit: u })}>{u}</Pill>
          ))}
        </Row>
        <Row label="Default barbell">
          {[15, 20].map((b) => (
            <Pill key={b} active={settings.barWeightKg === b} onClick={() => update({ barWeightKg: b })}>{b} kg</Pill>
          ))}
          {[35, 45].map((b) => (
            <Pill key={b} active={settings.barWeightKg === b} onClick={() => update({ barWeightKg: b })}>{b} lb</Pill>
          ))}
        </Row>

        <div className="rounded-lg border border-edge bg-panel-2/40 p-3">
          <p className="text-[11.5px] font-medium text-muted">Available plates</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {settings.plates.map((p) => (
              <span key={p} className="inline-flex items-center gap-1 rounded-md border border-edge bg-white/[0.03] px-2 py-1 text-[11px] tabular-nums text-ink">
                {p}
                <button type="button" onClick={() => update({ plates: settings.plates.filter((x) => x !== p) })} aria-label={`Remove plate ${p}`} className="text-faint hover:text-danger">
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <input
              inputMode="decimal"
              value={plateDraft}
              onChange={(e) => setPlateDraft(e.target.value)}
              placeholder="plate kg"
              className="field h-8 w-24 text-[12px]"
            />
            <button type="button" onClick={addPlate} className="btn-secondary h-8 px-2.5 text-[11px]">Add</button>
            <button type="button" onClick={() => update({ plates: DEFAULT_PLATES })} className="btn-ghost h-8 px-2.5 text-[11px]">Reset</button>
          </div>
        </div>

        <div className="rounded-lg border border-edge bg-panel-2/40 p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11.5px] font-medium text-muted">Gym profiles</p>
            <button type="button" onClick={addGym} className="btn-secondary h-7 px-2 text-[10.5px]"><Plus className="h-3 w-3" />Add</button>
          </div>
          <div className="mt-2 space-y-2">
            {settings.gymProfiles.map((gym) => (
              <div key={gym.id} className="rounded-md border border-edge bg-white/[0.02] p-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => update({ activeGymProfileId: gym.id })}
                    aria-pressed={settings.activeGymProfileId === gym.id}
                    className={cn("h-3 w-3 rounded-full border", settings.activeGymProfileId === gym.id ? "border-accent bg-accent" : "border-edge")}
                    aria-label={`Use ${gym.name}`}
                  />
                  <input
                    value={gym.name}
                    onChange={(e) => updateGym(gym.id, { name: e.target.value })}
                    className="field h-7 flex-1 border-0 bg-transparent px-1 text-[12px]"
                  />
                  <button type="button" onClick={() => removeGym(gym.id)} aria-label={`Remove ${gym.name}`} className="text-faint hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-5">
                  <span className="text-[10px] uppercase tracking-wider text-faint">Bar</span>
                  {[15, 20, 35, 45].map((b) => (
                    <Pill key={b} active={gym.barWeightKg === b} onClick={() => updateGym(gym.id, { barWeightKg: b })}>{b}</Pill>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Training, Warm-Ups & Auto-Progression">
        <Row label="Effort scale">
          {(["rir", "rpe"] as EffortScale[]).map((e) => (
            <Pill key={e} active={settings.effortScale === e} onClick={() => update({ effortScale: e })}>{e === "rir" ? "RIR 0–6+" : "RPE 5–10"}</Pill>
          ))}
        </Row>
        <Row label="Auto-progression">
          <Toggle on={settings.autoProgression} onChange={(v) => update({ autoProgression: v })} label="Auto-progression" />
        </Row>
        <Row label="Default warm-up">
          {(["off", "quick2", "standard3", "heavy4"] as WarmupProtocol[]).map((w) => (
            <Pill key={w} active={settings.warmupProtocol === w} onClick={() => update({ warmupProtocol: w })}>
              {w === "off" ? "Off" : w === "quick2" ? "2-Set Quick" : w === "standard3" ? "3-Set Standard" : "4-Set Heavy"}
            </Pill>
          ))}
        </Row>
        <Row label="Auto-start rest timer">
          <Toggle on={settings.autoStartRest} onChange={(v) => update({ autoStartRest: v })} label="Auto-start rest timer" />
        </Row>
        <Row label="Rest sound">
          <Toggle on={settings.restSound} onChange={(v) => update({ restSound: v })} label="Rest sound" />
        </Row>
        <Row label="Rest vibration">
          <Toggle on={settings.restVibration} onChange={(v) => update({ restVibration: v })} label="Rest vibration" />
        </Row>
      </Section>

      <Section title="Nutrition & Adaptive Expenditure">
        <Row label="Adaptive expenditure (TDEE)">
          <Toggle on={settings.adaptiveExpenditure} onChange={(v) => update({ adaptiveExpenditure: v })} label="Adaptive expenditure" />
        </Row>
        <Row label="Goal mode">
          {(["lean-bulk", "maintain", "cut", "recomp"] as GoalMode[]).map((g) => (
            <Pill key={g} active={settings.goalMode === g} onClick={() => update({ goalMode: g })}>{g}</Pill>
          ))}
        </Row>
        <Row label="Macro split">
          {(["high-protein", "balanced", "lower-carb", "custom"] as MacroPreset[]).map((m) => (
            <Pill key={m} active={settings.macroPreset === m} onClick={() => update({ macroPreset: m })}>{m}</Pill>
          ))}
        </Row>
      </Section>

      <Section title="AI Assistant & Cloud Sync" description="Synced Gemini / OpenAI-compatible settings. Reasoning effort is omitted for Gemini endpoints.">
        <AccountSyncCard />
      </Section>

      <ResetWipeSection />
    </div>
  );
}

function ResetWipeSection() {
  const { resetProgress, wipeTrainingState } = useApex();
  const [step, setStep] = useState<"idle" | "confirm-progress" | "confirm-wipe">("idle");
  const [token, setToken] = useState("");

  return (
    <Section title="Reset & Wipe Data" description="Clear progress back to zero. No sample/test entries are re-added.">
      <div className="space-y-2">
        <div className="rounded-lg border border-edge bg-panel-2/40 p-3">
          <p className="text-[12px] font-medium text-ink">Reset all progress & logs to zero</p>
          <p className="mt-1 text-[11px] leading-relaxed text-faint">
            Clears completed sessions, set history, PRs, readiness, and progress. Keeps your splits & exercise library.
          </p>
          {step !== "confirm-progress" ? (
            <button type="button" onClick={() => { setStep("confirm-progress"); setToken(""); }} className="btn-secondary mt-2 h-8 px-3 text-[11px]">Reset progress</button>
          ) : (
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => { resetProgress(); setStep("idle"); }} className="btn-primary h-8 px-3 text-[11px]">Confirm reset</button>
              <button type="button" onClick={() => setStep("idle")} className="btn-secondary h-8 px-3 text-[11px]">Cancel</button>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-danger/30 bg-danger/[0.06] p-3">
          <p className="text-[12px] font-medium text-ink">Reset & wipe everything to zero</p>
          <p className="mt-1 text-[11px] leading-relaxed text-faint">
            Deletes all splits/programs, workouts, sessions, logs, and progress. No sample/test data is re-seeded. Two-step confirm.
          </p>
          {step !== "confirm-wipe" ? (
            <button type="button" onClick={() => { setStep("confirm-wipe"); setToken(""); }} className="btn-secondary mt-2 h-8 px-3 text-[11px] text-danger">Wipe all data</button>
          ) : (
            <div className="mt-2 space-y-2">
              <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Type RESET" className="field h-8 w-32 text-[12px]" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={token !== "RESET"}
                  onClick={() => { wipeTrainingState(); setStep("idle"); setToken(""); }}
                  className="btn h-8 px-3 text-[11px] bg-danger text-white disabled:opacity-40"
                >Confirm wipe</button>
                <button type="button" onClick={() => { setStep("idle"); setToken(""); }} className="btn-secondary h-8 px-3 text-[11px]">Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Section>
  );
}
