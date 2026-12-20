"use client";

import { Dumbbell, Footprints, LayoutGrid, Scale, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isNavActive, navItems, type NavSlug } from "@/lib/site";
import { cn } from "@/lib/utils";

const ICONS: Record<NavSlug, LucideIcon> = {
  home: LayoutGrid,
  weight: Scale,
  hypertrophy: Dumbbell,
  endurance: Footprints,
};

// Schwebende Tab-Bar unten, nur auf dem Handy. Fest positioniert, damit sie
// beim Scrollen nicht mitwandert; der Platz darunter ist über
// `body { padding-bottom: var(--tabbar-h) }` in globals.css reserviert —
// so verdeckt sie nie den letzten Inhalt und nichts springt.
export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Module"
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-50 md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4 items-center rounded-[1.75rem] bg-popover/75 px-1.5 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.6)] backdrop-blur-2xl backdrop-saturate-150 surface">
        {navItems.map((item) => {
          const Icon = ICONS[item.slug];
          const active = isNavActive(item.href, pathname);
          return (
            <li key={item.slug} className="h-full py-1.5">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  // touch-manipulation: kein 300-ms-Doppeltipp-Delay.
                  "flex h-full touch-manipulation flex-col items-center justify-center gap-1 rounded-[1.35rem] text-[10px] font-medium transition-colors duration-150 select-none [-webkit-tap-highlight-color:transparent]",
                  active
                    ? "bg-foreground/[0.09] text-foreground"
                    : "text-muted-foreground active:bg-foreground/[0.06]",
                )}
              >
                <Icon
                  className={cn("size-[22px]", active && "text-primary")}
                  strokeWidth={active ? 2.2 : 1.8}
                  aria-hidden
                />
                {item.short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
