"use client";

import { cn } from "@/lib/utils";

type Option<T extends string> = {
  value: T;
  label: string;
};

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
  className?: string;
};

// Segmented Control im Aura-Stil:
// - Glas-Pill als Container, bricht nie um (scrollt notfalls seitlich)
// - Aktives Segment: invertiert (hell auf dunkel), wie die Desktop-Nav
// - Inaktive Segmente: muted-foreground, hover heller
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
}: Props<T>) {
  const padding =
    size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-[13px] sm:px-4 sm:text-sm";

  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex max-w-full items-center overflow-x-auto rounded-full bg-foreground/[0.05] p-1 [scrollbar-width:none] surface",
        className,
      )}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "shrink-0 rounded-full font-medium whitespace-nowrap transition-colors duration-150 [-webkit-tap-highlight-color:transparent]",
              padding,
              active
                ? "bg-foreground text-background shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
