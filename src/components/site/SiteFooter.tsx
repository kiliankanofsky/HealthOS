import Link from "next/link";

import { Logo } from "@/components/site/SiteHeader";
import { navItems, siteConfig } from "@/lib/site";

// Nur am Desktop — auf dem Handy übernimmt die Tab-Bar die Navigation, ein
// Footer darüber wäre doppelt.
export function SiteFooter() {
  return (
    <footer className="hidden border-t border-border/60 text-muted-foreground md:block">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-6 px-8 py-8 lg:px-10">
        <span className="flex items-center gap-2.5">
          <Logo />
          <span className="font-[family-name:var(--font-display)] text-lg text-foreground italic">
            {siteConfig.name}
          </span>
        </span>

        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.18em]">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ))}
        </nav>

        <p className="text-xs">Personal build · {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
