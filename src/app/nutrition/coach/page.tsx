import type { Metadata } from "next";
import { CoachPage } from "@/components/nutrition/coach-page";

export const metadata: Metadata = {
  title: "Nutrition · Coach",
};

export default function Page() {
  return <CoachPage />;
}
