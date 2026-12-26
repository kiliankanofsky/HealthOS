import { config } from "dotenv";

config({ path: ".env.local" });
config();

// Überträgt Gewicht + Wiederholungen der jeweils letzten Session in das
// gleichnamige Garmin-Workout (nur Vorgaben, Struktur bleibt unangetastet).
//
// Aufruf:
//   npm run garmin:workout-progression -- --dry-run   (zeigt nur, was sich ändern würde)
//   npm run garmin:workout-progression
//   npm run garmin:workout-progression -- --resend    (auch unveränderte Workouts an die Uhr senden)
//
// Gegen die Produktions-DB: set -a && source .env.local && set +a && USE_TURSO=1 npm run …

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const resend = process.argv.includes("--resend");
  // Garmin ist immer das echte Konto — die DB lokal aber meist ein veralteter
  // Stand. Ohne Turso würden echte Workouts mit alten Werten überschrieben.
  const usesTurso = Boolean(process.env.VERCEL) || process.env.USE_TURSO === "1";
  if (!usesTurso && !process.argv.includes("--allow-local")) {
    console.error(
      "Abbruch: Die lokale DB ist nicht die Produktions-DB, Garmin aber das echte Konto.\n" +
        "Gegen Produktion: set -a && source .env.local && set +a && USE_TURSO=1 npm run garmin:workout-progression -- --dry-run\n" +
        "Bewusst lokal: --allow-local anhängen.",
    );
    process.exit(1);
  }
  const { getGarminClient } = await import("../src/lib/integrations/garmin-strength");
  const { syncGarminWorkoutProgression } = await import(
    "../src/lib/integrations/garmin-workout-progression"
  );

  const client = await getGarminClient();
  const result = await syncGarminWorkoutProgression({ client, dryRun, resend });

  const fmt = (kg: number | null, reps: number | null) =>
    `${kg ?? "—"} kg × ${reps ?? "—"}`;
  for (const e of result.entries) {
    console.log(
      `\n${e.workout}  [${e.status}]${e.sessionDate ? `  Basis: Session ${e.sessionDate}` : ""}${e.reason ? `  — ${e.reason}` : ""}`,
    );
    for (const c of e.changes) {
      console.log(
        `  ${c.exercise.padEnd(42)} ${fmt(c.from.weightKg, c.from.reps).padEnd(16)} → ${fmt(c.to.weightKg, c.to.reps)}${c.basedOn !== e.sessionDate ? `  (aus Session ${c.basedOn})` : ""}`,
      );
    }
    if (e.skippedSteps.length > 0) {
      console.log(`  unverändert (keine verwertbaren Sätze): ${e.skippedSteps.join(", ")}`);
    }
    if (e.sentTo.length > 0) {
      console.log(`  bereitgelegt für: ${e.sentTo.join(", ")} (kommt beim nächsten Sync der Uhr an)`);
    }
    if (e.watchWarning) console.log(`  Hinweis: ${e.watchWarning}`);
  }
  console.log(`\n${dryRun ? "DRY-RUN — nichts hochgeladen." : `${result.updated} Workout(s) aktualisiert.`}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
