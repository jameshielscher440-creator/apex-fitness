"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { HistoryDetailView } from "@/components/history-detail-view";

function HistoryView() {
  const params = useSearchParams();
  return <HistoryDetailView sessionId={params.get("id") ?? ""} />;
}

export default function HistoryViewPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-faint">Loading session…</div>}>
      <HistoryView />
    </Suspense>
  );
}
