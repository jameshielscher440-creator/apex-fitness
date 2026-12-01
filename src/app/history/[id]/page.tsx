"use client";

import { useParams } from "next/navigation";
import { HistoryDetailView } from "@/components/history-detail-view";

export default function HistoryDetailPage() {
  const params = useParams<{ id: string }>();
  return <HistoryDetailView sessionId={params?.id ?? ""} />;
}
