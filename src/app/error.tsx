"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/15 bg-amber-300/[0.05]">
          <AlertTriangle className="h-6 w-6 text-amber-300/80" strokeWidth={1.7} />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.22em] text-faint">
          Something slipped
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
          Couldn&apos;t load this view
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The training database query failed or the page crashed. Nothing was deleted.
          Nutrition and local data still work. Try again, import a JSON backup, or use local desktop mode.
        </p>
        {error.digest && (
          <p className="mt-3 font-mono text-[9px] uppercase tracking-wider text-white/20">
            digest {error.digest}
          </p>
        )}
        <button type="button" onClick={reset} className="btn-primary mt-6 h-10 text-xs">
          <RotateCcw className="h-3.5 w-3.5" />
          Try again
        </button>
      </div>
    </div>
  );
}
