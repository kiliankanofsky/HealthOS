"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SettingsMenu } from "@/components/site/SettingsMenu";
import { isNavActive, navItems, siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

// Schlanke Glas-Leiste oben. Auf dem Handy nur Marke + Einstellungen — die
// Navigation sitzt dort unten in der Tab-Bar (site/TabBar), wo der Daumen ist.
// Ab md wandert die Navigation als Pill-Leiste in die Mitte.
//
// pt-[env(safe-area-inset-top)]: Als Home-Bildschirm-App läuft die Seite
// unter der Statusleiste (statusBarStyle black-translucent).
export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8 lg:px-10">
        <Link href="/" className="group flex items-center gap-2.5">
          <Monogram />
          <span className="font-heading text-[15px] font-semibold tracking-tight">
            {siteConfig.name}
          </span>
        </Link>

        <nav
          aria-label="Module"
          className="hidden items-center gap-0.5 rounded-full bg-foreground/[0.04] p-1 surface md:flex"
        >
          {navItems.map((item) => {
            const active = isNavActive(item.href, pathname);
            return (
              <Link
                key={item.slug}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <SettingsMenu />
      </div>
    </header>
  );
}

// Marke als Glyphe statt des weißen PNG-Kachel-Logos: das wirkte auf dem
// dunklen Grund wie ein Loch in der Leiste.
function Monogram() {
  return (
    <span
      aria-hidden
      className="inline-flex size-8 items-center justify-center rounded-[10px] bg-gradient-to-b from-foreground/15 to-foreground/5 font-[family-name:var(--font-display)] text-xl leading-none italic surface transition-transform duration-150 ease-out group-active:scale-95"
    >
      Π
    </span>
  );
}
