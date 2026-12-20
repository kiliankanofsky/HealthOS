"use client";

import Image from "next/image";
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
          <Logo />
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

// Original-App-Icon (dasselbe wie apple-icon.png und das Manifest-Icon).
export function Logo() {
  return (
    <span
      aria-hidden
      className="relative inline-flex size-8 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-foreground/10 transition-transform duration-150 ease-out group-active:scale-95"
    >
      <Image src="/logo.png" alt="" width={32} height={32} priority className="size-full object-contain" />
    </span>
  );
}
