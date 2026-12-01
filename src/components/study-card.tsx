"use client";

import { useState } from "react";
import { X } from "lucide-react";

export interface StudyCardData {
  title: string;
  body: string;
  context?: string;
  nuance?: string;
  apply?: string[];
  related?: string[];
}

export function StudyCard({ data }: { data: StudyCardData }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="card p-5 text-left transition hover:border-edge-strong">
        <h3 className="text-[13px] font-semibold text-ink">{data.title}</h3>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">{data.body}</p>
        <p className="mt-2 font-mono text-[8px] uppercase tracking-wider text-faint">Tap for deep dive</p>
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-edge-strong bg-[#15181f] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div><p className="eyebrow">Study</p><h2 className="mt-1.5 text-lg font-semibold tracking-[-0.02em] text-ink">{data.title}</h2></div>
              <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-white/[0.06] hover:text-ink"><X className="h-4 w-4" /></button>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">{data.body}</p>
            {data.context ? <Section title="Study context">{data.context}</Section> : null}
            {data.nuance ? <Section title="Nuance & limitations">{data.nuance}</Section> : null}
            {data.apply ? <Section title="How to apply"><ul className="space-y-1">{data.apply.map((a, i) => <li key={i}>• {a}</li>)}</ul></Section> : null}
            {data.related ? <Section title="Related in APEX"><ul className="space-y-1">{data.related.map((r, i) => <li key={i}>• {r}</li>)}</ul></Section> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mt-3 rounded-xl border border-white/[0.055] bg-white/[0.015] p-3"><p className="font-mono text-[8px] uppercase tracking-wider text-faint">{title}</p><div className="mt-1.5 text-[10.5px] leading-relaxed text-muted">{children}</div></div>;
}
