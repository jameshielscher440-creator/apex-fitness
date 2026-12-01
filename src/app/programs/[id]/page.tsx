"use client";

import { useParams } from "next/navigation";
import { ProgramDetailView } from "@/components/program-detail-view";

export default function ProgramDetailPage() {
  const params = useParams<{ id: string }>();
  return <ProgramDetailView programId={params?.id ?? ""} />;
}
