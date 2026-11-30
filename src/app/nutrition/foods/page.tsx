import type { Metadata } from "next";
import { FoodsPage } from "@/components/nutrition/foods-page";

export const metadata: Metadata = {
  title: "Nutrition · Food library",
};

export default function Page() {
  return <FoodsPage />;
}
