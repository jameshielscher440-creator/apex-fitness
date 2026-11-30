"use client";

import { useEffect } from "react";
import { idbSet } from "@/lib/idb";
import type { DashboardData } from "@/lib/types";

export function TrainingDataCache({ data }: { data: DashboardData }) {
  useEffect(() => {
    if (data.databaseAvailable === false) return;
    idbSet("training", data).catch(() => {});
  }, [data]);
  return null;
}
