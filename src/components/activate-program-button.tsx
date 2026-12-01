"use client";

import { useState } from "react";
import { Check, Loader2, Zap } from "lucide-react";
import { useApex } from "@/components/apex-provider";
import { toast } from "@/components/toast";
import { cn } from "@/lib/utils";

export function ActivateProgramButton({
  programId,
  isActive,
  className,
}: {
  programId: string;
  isActive: boolean;
  className?: string;
}) {
  const { activateProgram } = useApex();
  const [loading, setLoading] = useState(false);

  if (isActive) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.07] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300",
          className
        )}
      >
        <Check className="h-3 w-3" />
        Active split
      </span>
    );
  }

  function handleActivate() {
    if (loading) return;
    setLoading(true);
    const result = activateProgram(programId);
    if (!result.ok) {
      toast(result.error ?? "Could not activate the program.", "error");
      setLoading(false);
      return;
    }
    toast("Active program updated.", "success");
    setLoading(false);
  }

  return (
    <button
      type="button"
      onClick={handleActivate}
      disabled={loading}
      className={cn("btn-secondary h-9 px-3 text-xs", className)}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Zap className="h-3.5 w-3.5 text-accent" />
      )}
      Make active
    </button>
  );
}
