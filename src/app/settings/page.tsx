"use client";

import { PageHeader } from "@/components/ui/page-header";
import { AccountSyncCard } from "@/components/account-sync-card";

export default function Page() {
  return (
    <div>
      <PageHeader eyebrow="Local" title="Settings" description="AI assistant settings are stored in your browser, not committed to Git. Optional cloud sync uses Supabase." />
      <AccountSyncCard />
    </div>
  );
}
