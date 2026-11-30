import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { FocusWizard } from "@/components/focus-wizard";

export const metadata: Metadata = { title: "Focus & Split Builder" };

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Personalization" title="Focus-muscle builder" description="Choose priority muscles, schedule, equipment, and generate an evidence-based split. Nothing is forced—you can edit every exercise." />
      <FocusWizard />
    </div>
  );
}
