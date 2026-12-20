// =============================================================
// Single Source of Truth für Texte und Konfiguration der App.
// HIER ÄNDERST DU MANUELL: App-Name, Modul-Beschreibungen, Status,
// Promo-Banner, Footer.
//
// Pages und Komponenten ziehen ihre Texte aus diesem Modul.
// =============================================================

import type { Route } from "next";

export const siteConfig = {
  name: "HealthOS",
  tagline: "Modulares Health & Performance Dashboard",
  // Browser-Tab-Titel und Meta-Description (siehe app/layout.tsx).
  metaTitle: "HealthOS",
  metaDescription: "Modulares Health & Performance Dashboard.",
  // Optionaler Promo-Banner ganz oben auf der Home-Page.
  // Auf null setzen, um zu verstecken.
  promo: null as { text: string; href: Route } | null,
} as const;

// =============================================================
// Module = die drei Säulen der App. Reihenfolge bestimmt Display
// in Nav, Heroes und Pulse-Section.
// =============================================================

export type ModuleSlug = "weight" | "hypertrophy" | "endurance";

export type ModuleConfig = {
  slug: ModuleSlug;
  label: string;
  href: Route;
  // Kurzer Untertitel (Hero, Nav-Hover).
  hint: string;
  // Längere Beschreibung (Coming-Soon).
  description: string;
  // Verlauf-Farben für Tinted-Cards.
  gradientFrom: string;
  gradientTo: string;
  // Live ⇒ klickbar in Heroes; Coming Soon ⇒ leicht ausgegraut.
  available: boolean;
};

export const modules: ModuleConfig[] = [
  {
    slug: "weight",
    label: "Weight",
    href: "/weight",
    hint: "Trend, Schwankung, Ziel",
    description:
      "Tägliche Gewichts­messungen mit Glättung, Phasen­erkennung und Cheat-/Alkohol-Tags.",
    gradientFrom: "#1d1d1f",
    gradientTo: "#f59e0b",
    available: true,
  },
  {
    slug: "hypertrophy",
    label: "Hypertrophy",
    href: "/hypertrophy",
    hint: "Kraft, Volumen, Splits",
    description:
      "Logbuch für Upper A, Lower und Upper B mit e1RM-Charts und Garmin-Sync.",
    gradientFrom: "#3b0f0f",
    gradientTo: "#dc2626",
    available: true,
  },
  {
    slug: "endurance",
    label: "Endurance",
    href: "/endurance",
    hint: "Herzfrequenz, LT2, VO₂",
    description:
      "Lauf-Volumen, Kalender und Garmin-Performance (RHR, HRV, Sleep, Race-Predictions).",
    gradientFrom: "#0b3d2e",
    gradientTo: "#16a34a",
    available: true,
  },
];

// =============================================================
// Haupt-Navigation: Tab-Bar auf dem Handy, Pill-Nav am Desktop.
// Icons hängt die Client-Komponente (site/TabBar) über den slug an.
// =============================================================

// Nutrition hat keine eigene Seite (/nutrition leitet auf /weight um, die
// Ernährung steht dort unter dem Gewicht) — daher vier Tabs.
export type NavSlug = "home" | ModuleSlug;

export const navItems: { slug: NavSlug; label: string; short: string; href: Route }[] = [
  { slug: "home", label: "Übersicht", short: "Heute", href: "/" },
  { slug: "weight", label: "Weight", short: "Gewicht", href: "/weight" },
  { slug: "hypertrophy", label: "Hypertrophy", short: "Kraft", href: "/hypertrophy" },
  { slug: "endurance", label: "Endurance", short: "Ausdauer", href: "/endurance" },
];

export function isNavActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
