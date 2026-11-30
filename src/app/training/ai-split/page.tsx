import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { AICustomSplitGenerator } from "@/components/ai-custom-split-generator";

export const metadata: Metadata = { title: "AI Custom Split" };

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Generator" title="AI Custom Split" description="AI when configured; valid local fallback otherwise. Nothing invalid rendered." />
      <AICustomSplitGenerator />
    </div>
  );
}
