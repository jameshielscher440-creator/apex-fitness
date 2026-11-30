import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "@/components/toast";
import { AppProvider as NutritionAppProvider } from "@/components/nutrition/app-provider";
import { SyncProvider } from "@/components/sync-provider";

export const metadata: Metadata = {
  title: {
    default: "Apex — Training & Nutrition",
    template: "%s · Apex",
  },
  description:
    "One evidence-based, local-first app: train with progressive overload + volume landmarks, eat with adherence-neutral macros, trend weight, and adaptive expenditure.",
  applicationName: "Apex",
};

export const viewport: Viewport = {
  themeColor: "#0d0f12",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <NutritionAppProvider>
          <SyncProvider>
            <AppShell>{children}</AppShell>
            <Toaster />
          </SyncProvider>
        </NutritionAppProvider>
      </body>
    </html>
  );
}
