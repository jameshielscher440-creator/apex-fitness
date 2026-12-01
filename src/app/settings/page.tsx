"use client";

import { PageHeader } from "@/components/ui/page-header";
import { AccountSyncCard } from "@/components/account-sync-card";

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Local + optional cloud" title="Settings" description="AI assistant settings are stored on this device and sync to your private Supabase row when signed in. No API keys are ever committed to Git. Optional cloud sync uses Supabase." />
      <AccountSyncCard />
    </div>
  );
}
