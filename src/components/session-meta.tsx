"use client";

import { MessageSquare } from "lucide-react";
import { MUSCLE_GROUPS, MUSCLE_META, type MuscleGroup } from "@/lib/constants";
import { cn } from "@/lib/utils";

function focusTokens(focus: string): string[] {
  return focus
    .split("·")
    .map((token) => token.trim())
    .filter(Boolean);
}

export function SessionMeta({
  name,
  onName,
  focus,
  onFocus,
  notes,
  onNotes,
  eyebrow,
  namePlaceholder = "Workout name",
  autoFocusName = false,
}: {
  name: string;
  onName: (value: string) => void;
  focus: string;
  onFocus: (value: string) => void;
  notes: string;
  onNotes: (value: string) => void;
  eyebrow?: string;
  namePlaceholder?: string;
  autoFocusName?: boolean;
}) {
  const tokens = focusTokens(focus);
  const selected = new Set(
    tokens.filter((token): token is MuscleGroup =>
      (MUSCLE_GROUPS as readonly string[]).includes(token),
    ),
  );

  function toggleMuscle(muscle: MuscleGroup) {
    if (selected.has(muscle)) {
      onFocus(tokens.filter((token) => token !== muscle).join(" · "));
      return;
    }
    onFocus([...tokens, muscle].join(" · "));
  }

  return (
    <section className="border-b border-white/[0.06] pb-4">
      {eyebrow ? (
        <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-faint">
          {eyebrow}
        </p>
      ) : null}
      <input
        value={name}
        onChange={(event) => onName(event.target.value)}
        maxLength={80}
        autoFocus={autoFocusName}
        placeholder={namePlaceholder}
        aria-label="Workout name"
        className="w-full bg-transparent text-[22px] font-semibold tracking-[-0.02em] text-ink outline-none placeholder:text-white/20 sm:text-[26px]"
      />

      <div className="scrollbar-none mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
        <span className="mr-1 shrink-0 font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
          Focus
        </span>
        {MUSCLE_GROUPS.map((muscle) => {
          const active = selected.has(muscle);
          const color = MUSCLE_META[muscle].color;
          return (
            <button
              key={muscle}
              type="button"
              onClick={() => toggleMuscle(muscle)}
              className={cn(
                "shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-medium transition",
                active ? "text-ink" : "border-white/[0.06] text-faint hover:text-muted",
              )}
              style={
                active
                  ? {
                      borderColor: `${color}45`,
                      backgroundColor: `${color}12`,
                    }
                  : undefined
              }
              aria-pressed={active}
            >
              {muscle}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-white/20" />
        <input
          value={notes}
          onChange={(event) => onNotes(event.target.value)}
          maxLength={500}
          placeholder="Session note — intent, cue, or focus for today."
          aria-label="Session note"
          className="min-w-0 flex-1 bg-transparent text-[11.5px] text-muted outline-none placeholder:text-white/25"
        />
      </div>
    </section>
  );
}
