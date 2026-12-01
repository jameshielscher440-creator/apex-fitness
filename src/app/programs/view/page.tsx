"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProgramDetailView } from "@/components/program-detail-view";

function ProgramView() {
  const params = useSearchParams();
  return <ProgramDetailView programId={params.get("id") ?? ""} />;
}

export default function ProgramViewPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-faint">Loading program…</div>}>
      <ProgramView />
    </Suspense>
  );
}
