import type { Metadata } from "next";
import { TrendsPage } from "@/components/nutrition/trends-page";

export const metadata: Metadata = {
  title: "Nutrition · Trends & energy",
};

export default function Page() {
  return <TrendsPage />;
}
