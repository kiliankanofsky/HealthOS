import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";

import { ThemeProvider } from "@/components/site/ThemeProvider";
import { siteConfig } from "@/lib/site";

import "./globals.css";

// Drei Schriften, alle über next/font selbst gehostet und vorgeladen.
// `display: "optional"` statt "swap": Ist die Schrift nicht in ~100 ms da,
// bleibt die (größen-angepasste) Fallback-Schrift für diesen Aufruf stehen,
// statt mitten im Lesen getauscht zu werden. Gemessen hat der Tausch auf
// Slow 4G Absätze um eine Zeile umbrechen lassen (Layout-Shift nach ~1,8 s).
// Ab dem zweiten Aufruf — in der Home-Bildschirm-App also praktisch immer —
// kommt die echte Schrift aus dem Cache.
//   Geist          — UI-Text und Kennzahlen
//   Geist Mono     — Labels / Eyebrows („Instrumenten-Ebene")
//   Instrument Serif (kursiv) — Seitentitel
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "optional",
});
const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "optional",
});
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  display: "optional",
});

export const metadata: Metadata = {
  title: {
    default: siteConfig.metaTitle,
    template: `%s · ${siteConfig.metaTitle}`,
  },
  description: siteConfig.metaDescription,
  applicationName: siteConfig.name,
  // Vom Home-Bildschirm gestartet läuft HealthOS als eigene App ohne
  // Safari-Leisten (siehe app/manifest.ts).
  appleWebApp: {
    capable: true,
    title: siteConfig.name,
    statusBarStyle: "black-translucent",
  },
  // Apple-Style: keine Telefonnummer-Auto-Detection.
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  // `cover` + env(safe-area-inset-*) im CSS: Inhalt läuft unter Notch und
  // Home-Indicator, Tab-Bar und Header halten selbst Abstand.
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
  themeColor: "#07080d",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: next-themes setzt die .dark-Klasse auf <html>
    // schon vor der Hydration — ohne das Flag meckert React über den Diff.
    <html
      lang="de"
      className={`${geist.variable} ${geistMono.variable} ${instrumentSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
