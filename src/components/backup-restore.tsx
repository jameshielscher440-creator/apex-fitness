"use client";

import { useRef, useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { exportTrainingBackup, importTrainingBackup } from "@/app/actions";
import { toast } from "@/components/toast";
import { useApp } from "@/components/nutrition/app-provider";

export function BackupRestore() {
  const { state, toast: appToast } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function exportAll() {
    setBusy(true);
    try {
      const training = await exportTrainingBackup();
      const nutrition = state;
      const focus = typeof window !== "undefined" ? localStorage.getItem("apex.focus.v1") : null;
      const readiness = typeof window !== "undefined" ? localStorage.getItem("apex.readiness.v1") : null;
      const payload = { version: 1, exportedAt: new Date().toISOString(), training, nutrition, focus, readiness };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `apex-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast("Backup exported", "success");
    } catch {
      toast("Export failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function importAll(file: File) {
    setBusy(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      if (!payload || payload.version !== 1) throw new Error("bad");
      if (payload.training) {
        const result = await importTrainingBackup(payload.training);
        if (!result.ok) throw new Error(result.error);
      }
      if (payload.nutrition) {
        localStorage.setItem("trendline.state.v1", JSON.stringify(payload.nutrition));
      }
      if (payload.focus) localStorage.setItem("apex.focus.v1", payload.focus);
      toast("Backup imported. Reload to apply.", "success");
      appToast("Backup imported", "success");
    } catch {
      toast("Import failed. Check file.", "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg border border-accent/20 bg-accent/[0.07] text-accent"><Download className="h-4 w-4" /></span>
        <div>
          <p className="eyebrow">Backup & restore</p>
          <h3 className="mt-0.5 text-[13px] font-semibold text-ink">JSON export/import</h3>
        </div>
      </div>
      <p className="text-[11px] text-muted">Exports training DB, nutrition localStorage, focus profile, and settings. Import restores training data and overwrites nutrition localStorage.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={exportAll} disabled={busy} className="btn-primary h-10 text-xs">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Export JSON
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="btn-secondary h-10 text-xs">
          <Upload className="h-3.5 w-3.5" /> Import JSON
        </button>
        <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importAll(f); }} />
      </div>
    </div>
  );
}
