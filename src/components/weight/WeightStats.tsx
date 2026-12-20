import {
  diff,
  formatAvg,
  formatTrend,
  type WeightStats,
} from "@/lib/utils/weight-stats";

type Props = {
  stats: WeightStats;
};

// Eine Kennzahl-Karte statt drei gestapelter: das aktuelle Gewicht groß
// (Stat-Template-Optik), darunter der Wochenschnitt und seine beiden
// Vergleiche. Früher zeigten zwei Karten denselben Wochenwert doppelt.
export function WeightStatCards({ stats }: Props) {
  const weekVsPrev = formatTrend(diff(stats.weekAvg.avg, stats.prevWeekAvg.avg));
  const weekVsBaseline = formatTrend(diff(stats.weekAvg.avg, stats.fourWeekAvg.avg));

  return (
    <section className="relative overflow-hidden rounded-3xl bg-card p-6 surface sm:p-8">
      {/* Leiser Glow hinter der Zahl. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/20 blur-3xl"
      />

      <div className="relative grid gap-8 sm:grid-cols-[1.3fr_1fr] sm:items-end">
        <div>
          <p className="text-[11px] font-medium tracking-[0.2em] text-muted-foreground uppercase">
            Aktuell
          </p>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="text-7xl leading-[0.85] font-semibold tracking-[-0.04em] tabular-nums">
              {stats.current !== null ? stats.current.toFixed(1) : "–"}
            </span>
            <span className="text-lg font-medium text-muted-foreground">kg</span>
          </p>
          <p className="mt-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
            {stats.currentDate ? formatDate(stats.currentDate) : "Keine Daten"}
          </p>
        </div>

        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-border">
          <Metric label="Ø Woche" value={formatAvg(stats.weekAvg.avg).replace(" kg", "")} />
          <Metric
            label="Vorwoche"
            value={weekVsPrev.text.replace(" kg", "")}
            tone={weekVsPrev.direction}
          />
          <Metric
            label="4 Wochen"
            value={weekVsBaseline.text.replace(" kg", "")}
            tone={weekVsBaseline.direction}
          />
        </dl>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  tone = "none",
}: {
  label: string;
  value: string;
  tone?: "up" | "down" | "flat" | "none";
}) {
  return (
    <div className="bg-popover/80 px-3 py-3">
      <dt className="text-[9.5px] font-medium tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className={`mt-1.5 text-lg leading-none font-semibold tabular-nums ${trendColorClass(tone)}`}>
        {value}
      </dd>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "long",
    timeZone: "UTC",
  });
}

// Gewicht runter = grün, rauf = orange — unabhängig von der Phase, wie bisher.
function trendColorClass(dir: "up" | "down" | "flat" | "none"): string {
  switch (dir) {
    case "up":
      return "text-orange-400";
    case "down":
      return "text-emerald-400";
    default:
      return "text-foreground";
  }
}
