import Link from "next/link";
import { ArrowLeft, Compass, Dumbbell } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/[0.07] bg-white/[0.025]">
          <Compass className="h-6 w-6 text-accent/70" strokeWidth={1.7} />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.22em] text-faint">
          404 · Off the map
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-ink">
          That page isn&apos;t on the log
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The workout, session, or program you were looking for may have been
          deleted — or the link is wrong. Your training data is still safe in
          SQLite.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <Link href="/" className="btn-primary h-10 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to dashboard
          </Link>
          <Link href="/programs" className="btn-secondary h-10 text-xs">
            <Dumbbell className="h-3.5 w-3.5" />
            Browse programs
          </Link>
        </div>
      </div>
    </div>
  );
}
