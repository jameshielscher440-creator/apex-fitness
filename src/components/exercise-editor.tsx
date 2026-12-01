"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { YouTubeLinkInput } from "@/components/youtube-embed";
import { toast } from "@/components/toast";
import { EQUIPMENT_OPTIONS, MUSCLE_GROUPS } from "@/lib/constants";
import type { LibraryExercise } from "@/lib/types";

const MOVEMENT_OPTIONS = ["Push", "Pull", "Squat", "Hinge", "Isolation", "Carry", "Mixed"];
const STRETCH_OPTIONS = ["Full range", "Long-head stretch", "Peak contraction", "Eccentric lengthening", "Anti-rotation", "Anti-extension", "Stretch + peak contraction"];
const JOINT_OPTIONS = ["shoulder-friendly", "lower-back-friendly", "knee-friendly", "elbow-friendly", "hip-friendly", "ankle-friendly", "stabilised", "reduce range if discomfort"];

export function ExerciseEditor({ exercise }: { exercise: LibraryExercise }) {
  const router = useRouter();
  const { updateExercise } = useApex();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(exercise.name);
  const [group, setGroup] = useState(exercise.muscleGroup);
  const [secondaryMuscles, setSecondaryMuscles] = useState(exercise.secondaryMuscles ?? "");
  const [equipment, setEquipment] = useState(exercise.equipment);
  const [cues, setCues] = useState(exercise.cues ?? "");
  const [videoUrl, setVideoUrl] = useState(exercise.videoUrl ?? "");
  const [tempo, setTempo] = useState(exercise.tempo ?? "");
  const [movementPattern, setMovementPattern] = useState(exercise.movementPattern ?? "");
  const [stretchBias, setStretchBias] = useState(exercise.stretchBias ?? "");
  const [jointComfort, setJointComfort] = useState(exercise.jointComfort ?? "");
  const [commonMistakes, setCommonMistakes] = useState(exercise.commonMistakes ?? "");

  function reset() {
    setName(exercise.name);
    setGroup(exercise.muscleGroup);
    setSecondaryMuscles(exercise.secondaryMuscles ?? "");
    setEquipment(exercise.equipment);
    setCues(exercise.cues ?? "");
    setVideoUrl(exercise.videoUrl ?? "");
    setTempo(exercise.tempo ?? "");
    setMovementPattern(exercise.movementPattern ?? "");
    setStretchBias(exercise.stretchBias ?? "");
    setJointComfort(exercise.jointComfort ?? "");
    setCommonMistakes(exercise.commonMistakes ?? "");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const result = updateExercise({
        id: exercise.id,
        name,
        muscleGroup: group,
        secondaryMuscles: secondaryMuscles.trim() || null,
        equipment,
        cues,
        videoUrl: videoUrl.trim() || null,
        tempo: tempo.trim() || null,
        movementPattern: movementPattern.trim() || null,
        stretchBias: stretchBias.trim() || null,
        jointComfort: jointComfort.trim() || null,
        commonMistakes: commonMistakes.trim() || null,
      });
      if (!result.ok) {
        toast(result.error ?? "Could not update exercise.", "error");
        setSaving(false);
        return;
      }
      toast("Exercise updated", "success");
      setSaving(false);
      setOpen(false);
    } catch {
      toast("Could not update exercise.", "error");
      setSaving(false);
    }
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => { reset(); setOpen(true); }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-edge bg-white/[0.02] px-2.5 py-1.5 text-[10px] font-medium text-muted hover:border-edge-strong hover:text-ink"
      >
        <Pencil className="h-3 w-3" />
        Edit exercise
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5"
          onMouseDown={(event) => { if (event.target === event.currentTarget) { reset(); setOpen(false); } }}
        >
          <form onSubmit={handleSubmit} role="dialog" aria-modal="true" aria-labelledby={`edit-${exercise.id}`} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-edge-strong bg-[#15181f] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Edit exercise</p>
                <h2 id={`edit-${exercise.id}`} className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-ink">{exercise.name}</h2>
              </div>
              <button type="button" onClick={() => { reset(); setOpen(false); }} className="grid h-8 w-8 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3.5">
              <Field label="Exercise name" htmlFor={`name-${exercise.id}`}>
                <input id={`name-${exercise.id}`} value={name} onChange={(e) => setName(e.target.value)} className="field" maxLength={80} required />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Muscle group" htmlFor={`group-${exercise.id}`}>
                  <select id={`group-${exercise.id}`} value={group} onChange={(e) => setGroup(e.target.value)} className="field appearance-none">
                    {MUSCLE_GROUPS.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </Field>
                <Field label="Equipment" htmlFor={`equip-${exercise.id}`}>
                  <select id={`equip-${exercise.id}`} value={equipment} onChange={(e) => setEquipment(e.target.value)} className="field appearance-none">
                    {EQUIPMENT_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                    {!EQUIPMENT_OPTIONS.includes(equipment as (typeof EQUIPMENT_OPTIONS)[number]) ? <option value={equipment}>{equipment}</option> : null}
                  </select>
                </Field>
              </div>

              <Field label="Secondary muscles" htmlFor={`secondary-${exercise.id}`}>
                <input id={`secondary-${exercise.id}`} value={secondaryMuscles} onChange={(e) => setSecondaryMuscles(e.target.value)} placeholder="e.g. Front delts, triceps" className="field" maxLength={200} />
              </Field>

              <Field label="Execution cues" htmlFor={`cues-${exercise.id}`}>
                <textarea id={`cues-${exercise.id}`} value={cues} onChange={(e) => setCues(e.target.value)} className="field min-h-[80px] resize-none" maxLength={600} />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tempo" htmlFor={`tempo-${exercise.id}`}>
                  <input id={`tempo-${exercise.id}`} value={tempo} onChange={(e) => setTempo(e.target.value)} placeholder="2s eccentric, smooth concentric" className="field" maxLength={40} />
                </Field>
                <Field label="Movement pattern" htmlFor={`movement-${exercise.id}`}>
                  <input id={`movement-${exercise.id}`} value={movementPattern} onChange={(e) => setMovementPattern(e.target.value)} list={`movement-list-${exercise.id}`} placeholder="Push / Pull / Squat / Hinge…" className="field" maxLength={60} />
                  <datalist id={`movement-list-${exercise.id}`}>{MOVEMENT_OPTIONS.map((o) => <option key={o} value={o} />)}</datalist>
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Stretch bias" htmlFor={`stretch-${exercise.id}`}>
                  <input id={`stretch-${exercise.id}`} value={stretchBias} onChange={(e) => setStretchBias(e.target.value)} list={`stretch-list-${exercise.id}`} placeholder="Full range / long-head stretch…" className="field" maxLength={60} />
                  <datalist id={`stretch-list-${exercise.id}`}>{STRETCH_OPTIONS.map((o) => <option key={o} value={o} />)}</datalist>
                </Field>
                <Field label="Joint comfort" htmlFor={`joint-${exercise.id}`}>
                  <input id={`joint-${exercise.id}`} value={jointComfort} onChange={(e) => setJointComfort(e.target.value)} list={`joint-list-${exercise.id}`} placeholder="shoulder-friendly; reduce range…" className="field" maxLength={120} />
                  <datalist id={`joint-list-${exercise.id}`}>{JOINT_OPTIONS.map((o) => <option key={o} value={o} />)}</datalist>
                </Field>
              </div>

              <Field label="Common mistakes" htmlFor={`mistakes-${exercise.id}`}>
                <textarea id={`mistakes-${exercise.id}`} value={commonMistakes} onChange={(e) => setCommonMistakes(e.target.value)} className="field min-h-[70px] resize-none" maxLength={600} />
              </Field>

              <YouTubeLinkInput id={`video-${exercise.id}`} value={videoUrl} onChange={setVideoUrl} />
            </div>

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => { reset(); setOpen(false); }} className="btn-secondary h-10 flex-1 text-xs">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary h-10 flex-1 text-xs">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Save changes
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="eyebrow mb-1.5 block" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}
