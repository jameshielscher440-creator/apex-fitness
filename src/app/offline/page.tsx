"use client";

import Link from "next/link";
import { CloudOff, Dumbbell, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] text-amber-200">
        <CloudOff className="h-6 w-6" />
      </span>
      <h1 className="mt-5 text-3xl font-semibold tracking-[-0.04em] text-ink">
        You&apos;re offline
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Apex still works. Every set you log is saved on this device first and will
        sync automatically when you reconnect.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn-primary h-10 text-xs">
          <Dumbbell className="h-4 w-4" />
          Open dashboard
        </Link>
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary h-10 text-xs">
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      </div>
    </div>
  );
}
