"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

// Schaltet die `.dark`-Klasse auf <html> (siehe globals.css) und merkt sich
// die Wahl in localStorage. Standard ist Dunkel — das Aura-Design ist dunkel
// gedacht, Hell bleibt im Einstellungs-Menü wählbar. Als Client-Komponente
// im Server-Layout braucht <html> `suppressHydrationWarning`, weil
// next-themes die Klasse schon vor der React-Hydration setzt.
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
