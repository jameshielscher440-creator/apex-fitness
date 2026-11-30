import type { Metadata } from "next";
import { TodayPage } from "@/components/nutrition/today-page";

export const metadata: Metadata = {
  title: "Nutrition · Today",
};

export default function Page() {
  return <TodayPage />;
}
