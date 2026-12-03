import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "@/components/toast";
import { AppProvider as NutritionAppProvider } from "@/components/nutrition/app-provider";
import { ApexProvider } from "@/components/apex-provider";
import { SyncProvider } from "@/components/sync-provider";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { SettingsProvider, ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: {
    default: "Apex — Training & Nutrition",
    template: "%s · Apex",
  },
  description:
    "One evidence-based, local-first app: train with progressive overload + volume landmarks, eat with adherence-neutral macros, trend weight, and adaptive expenditure.",
  applicationName: "Apex",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Apex",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0C" },
  ],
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
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem("apex.settings.v1");var t=s?(JSON.parse(s).theme||"dark"):"dark";var sys=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var r=t==="system"?(sys?"dark":"light"):(t==="light"?"light":"dark");var d=document.documentElement;d.setAttribute("data-theme",r);d.classList.toggle("dark",r==="dark");d.classList.toggle("light",r==="light");d.style.colorScheme=r;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",r==="dark"?"#0B0B0C":"#FFFFFF");}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-dvh overflow-x-hidden">
        <ServiceWorkerRegister />
        <SettingsProvider>
          <ThemeProvider>
            <NutritionAppProvider>
              <ApexProvider>
                <SyncProvider>
                  <AppShell>{children}</AppShell>
                  <Toaster />
                </SyncProvider>
              </ApexProvider>
            </NutritionAppProvider>
          </ThemeProvider>
        </SettingsProvider>
      </body>
    </html>
  );
}
