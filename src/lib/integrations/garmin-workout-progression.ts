import { GarminConnect } from "@gooin/garmin-connect";

import {
  buildExerciseAliasMap,
  getAllTemplates,
  getOverridesForSession,
  getSessionsByTemplate,
  getSetsBySession,
  getTemplateExercises,
} from "@/lib/db/queries";

// ============================================================
// Garmin-Workout-Progression.
//
// Nach jedem Training sollen Gewicht und Wiederholungen der letzten Session
// als Vorgabe im gleichnamigen Garmin-Workout landen (Einheit "Push" →
// Garmin-Workout "Push"), damit die Uhr beim nächsten Mal die richtigen
// Werte vorschlägt.
//
// HARTE REGEL: Struktur des Workouts wird NIE verändert — keine Übung, keine
// Reihenfolge, keine Satzzahl, keine Pausen. Geändert werden ausschließlich
// pro Übungs-Schritt `weightValue` sowie das Ende-Kriterium
// (`lap.button` → `reps` mit Wiederholungszahl). Abgesichert doppelt:
//   1. Vor dem Upload: Struktur-Fingerprint alt vs. neu muss identisch sein.
//   2. Nach dem Upload: Workout neu laden und Fingerprint erneut prüfen;
//      weicht er ab, wird das Original zurückgeschrieben.
//
// Idempotent: stimmen die Vorgaben schon, wird nichts hochgeladen. Deshalb
// kann der Schritt bei jedem Sync laufen, ohne eigenen Zustand zu speichern.
// ============================================================

const WORKOUT_URL = "https://connectapi.garmin.com/workout-service/workout";

const REPS_END_CONDITION = {
  conditionTypeId: 10,
  conditionTypeKey: "reps",
  displayOrder: 10,
  displayable: true,
} as const;

type EndCondition = {
  conditionTypeId: number;
  conditionTypeKey: string;
  displayOrder?: number;
  displayable?: boolean;
};

type WorkoutStep = {
  type: string; // "ExecutableStepDTO" | "RepeatGroupDTO"
  stepId?: number;
  stepOrder: number;
  stepType: { stepTypeKey: string };
  childStepId?: number | null;
  numberOfIterations?: number;
  smartRepeat?: boolean;
  skipLastRestStep?: boolean | null;
  workoutSteps?: WorkoutStep[];
  endCondition?: EndCondition;
  endConditionValue?: number | null;
  category?: string | null;
  exerciseName?: string | null;
  weightValue?: number | null;
  weightUnit?: { unitKey?: string | null } | null;
  [key: string]: unknown;
};

type WorkoutDetail = {
  workoutId: number;
  workoutName: string;
  sportType?: { sportTypeKey?: string };
  workoutSegments: Array<{ workoutSteps: WorkoutStep[]; [key: string]: unknown }>;
  [key: string]: unknown;
};

type WorkoutListItem = {
  workoutId: number;
  workoutName: string;
  sportType?: { sportTypeKey?: string };
};

export type StepChange = {
  exercise: string;
  // Datum der Session, aus der die Vorgabe stammt (bei übersprungenen
  // Übungen älter als die letzte Session).
  basedOn: string;
  from: { weightKg: number | null; reps: number | null };
  to: { weightKg: number | null; reps: number };
};

export type WorkoutProgressionEntry = {
  workout: string;
  sessionDate: string | null;
  status: "updated" | "unchanged" | "skipped" | "dry-run" | "error";
  reason?: string;
  changes: StepChange[];
  skippedSteps: string[];
};

export type WorkoutProgressionResult = {
  updated: number;
  entries: WorkoutProgressionEntry[];
};

// Ziel-Vorgabe pro Übung aus der letzten Session (siehe targetsForTemplate).
type Target = { weightKg: number; reps: number; sessionDate: string };

// ---- Struktur-Fingerprint ----
// Alles, was NICHT verändert werden darf. Gewicht und Reps-Ende-Kriterium der
// Übungs-Schritte sind bewusst ausgenommen — sie sind das, was wir setzen.
function fingerprint(workout: WorkoutDetail): string {
  const walk = (steps: WorkoutStep[]): unknown[] =>
    steps.map((s) => {
      const base = {
        type: s.type,
        order: s.stepOrder,
        stepType: s.stepType?.stepTypeKey,
        child: s.childStepId ?? null,
      };
      if (s.type === "RepeatGroupDTO") {
        return {
          ...base,
          iterations: s.numberOfIterations,
          smart: s.smartRepeat ?? null,
          skipLastRest: s.skipLastRestStep ?? null,
          steps: walk(s.workoutSteps ?? []),
        };
      }
      const isExercise = s.stepType?.stepTypeKey === "interval";
      return {
        ...base,
        category: s.category ?? null,
        exercise: s.exerciseName || null,
        // Pausen/Warm-up behalten ihr Ende-Kriterium komplett.
        end: isExercise ? null : [s.endCondition?.conditionTypeKey, s.endConditionValue ?? null],
        restWeight: isExercise ? null : (s.weightValue ?? null),
      };
    });
  return JSON.stringify({
    name: workoutNameKey(workout.workoutName),
    sport: workout.sportType?.sportTypeKey ?? null,
    segments: workout.workoutSegments.map((seg) => walk(seg.workoutSteps)),
  });
}

function workoutNameKey(name: string | null | undefined): string {
  return (name ?? "").trim().toLowerCase();
}

// Garmin speichert bei "Übung ohne genaue Variante" einen leeren String als
// exerciseName — dann zählt die Kategorie (z.B. "FLYE"), wie beim Import.
function stepCode(step: WorkoutStep): string | null {
  return step.exerciseName || step.category || null;
}

function forEachExerciseStep(
  workout: WorkoutDetail,
  fn: (step: WorkoutStep) => void,
): void {
  const walk = (steps: WorkoutStep[]) => {
    for (const s of steps) {
      if (s.type === "RepeatGroupDTO") walk(s.workoutSteps ?? []);
      else if (s.stepType?.stepTypeKey === "interval") fn(s);
    }
  };
  for (const seg of workout.workoutSegments) walk(seg.workoutSteps);
}

function currentReps(step: WorkoutStep): number | null {
  return step.endCondition?.conditionTypeKey === "reps"
    ? (step.endConditionValue ?? null)
    : null;
}

// Wie weit zurück eine übersprungene Übung ihren letzten Wert holen darf.
// 10 Sessions ≈ 3–5 Wochen — älter wäre eher eine veraltete Vorgabe.
const FALLBACK_SESSIONS = 10;

// Vorgaben je Übungs-ID: erster Satz (Gewicht + Reps) aus der jüngsten
// Session, in der die Übung wirklich gemacht wurde. Meist ist das die letzte
// Session; wurde die Übung dort übersprungen, zählt die davor usw. — sonst
// bliebe auf der Uhr still ein Wert stehen, der nie aktualisiert wird.
// Slots mit Override (anderes Gerät) zählen in jener Session nicht: deren
// Gewicht gehört zu einer anderen Übung.
async function targetsForTemplate(
  templateId: number,
): Promise<{ sessionDate: string | null; targets: Map<number, Target> }> {
  const sessions = await getSessionsByTemplate(templateId); // neueste zuerst
  const targets = new Map<number, Target>();
  if (sessions.length === 0) return { sessionDate: null, targets };

  const slots = await getTemplateExercises(templateId);
  const open = new Set(slots.map((s) => s.templateExercise.id));

  for (const session of sessions.slice(0, FALLBACK_SESSIONS)) {
    if (open.size === 0) break;
    const [sets, overrides] = await Promise.all([
      getSetsBySession(session.id),
      getOverridesForSession(session.id),
    ]);
    const overridden = new Set(overrides.map((o) => o.templateExerciseId));

    for (const slot of slots) {
      const slotId = slot.templateExercise.id;
      if (!open.has(slotId) || overridden.has(slotId)) continue;
      const slotSets = sets.filter(
        (s) =>
          s.templateExerciseId === slotId &&
          s.weightKg != null &&
          s.reps != null &&
          s.reps > 0,
      );
      if (slotSets.length === 0) continue;
      const first = slotSets.reduce((a, b) => (b.setNumber < a.setNumber ? b : a));
      targets.set(slot.exercise.id, {
        weightKg: first.weightKg ?? 0,
        reps: first.reps ?? 0,
        sessionDate: session.date,
      });
      open.delete(slotId);
    }
  }
  return { sessionDate: sessions[0].date, targets };
}

export async function syncGarminWorkoutProgression(options: {
  client: GarminConnect;
  dryRun?: boolean;
}): Promise<WorkoutProgressionResult> {
  const { client, dryRun = false } = options;
  const result: WorkoutProgressionResult = { updated: 0, entries: [] };

  const templates = (await getAllTemplates()).filter(
    (t) => !t.archived && t.inRotation,
  );
  if (templates.length === 0) return result;

  const aliasMap = await buildExerciseAliasMap();
  const list = (await client.getWorkouts(0, 200)) as unknown as WorkoutListItem[];
  const strengthWorkouts = list.filter(
    (w) => w.sportType?.sportTypeKey === "strength_training",
  );

  for (const tpl of templates) {
    const matches = strengthWorkouts.filter(
      (w) => workoutNameKey(w.workoutName) === workoutNameKey(tpl.name),
    );
    const entry: WorkoutProgressionEntry = {
      workout: tpl.name,
      sessionDate: null,
      status: "skipped",
      changes: [],
      skippedSteps: [],
    };
    result.entries.push(entry);

    if (matches.length !== 1) {
      entry.reason =
        matches.length === 0
          ? "kein Garmin-Workout mit diesem Namen"
          : "mehrere Garmin-Workouts mit diesem Namen — nicht eindeutig";
      continue;
    }

    try {
      const { sessionDate, targets } = await targetsForTemplate(tpl.id);
      entry.sessionDate = sessionDate;
      if (!sessionDate) {
        entry.reason = "noch keine Session in HealthOS";
        continue;
      }

      const url = `${WORKOUT_URL}/${matches[0].workoutId}`;
      const original = await client.client.get<WorkoutDetail>(url);
      const updated = structuredClone(original);

      forEachExerciseStep(updated, (step) => {
        const code = stepCode(step);
        const exerciseId = code ? aliasMap.get(code.toLowerCase()) : undefined;
        const target = exerciseId != null ? targets.get(exerciseId) : undefined;
        if (!target) {
          entry.skippedSteps.push(code ?? "(ohne Code)");
          return;
        }
        const fromWeight = step.weightValue ?? null;
        const fromReps = currentReps(step);
        // Gewicht 0 (z.B. Körpergewicht) nicht als "0 kg" eintragen.
        const toWeight = target.weightKg > 0 ? target.weightKg : fromWeight;
        if (fromWeight === toWeight && fromReps === target.reps) return;

        step.weightValue = toWeight;
        step.endCondition = { ...REPS_END_CONDITION };
        step.endConditionValue = target.reps;
        entry.changes.push({
          exercise: code ?? "?",
          basedOn: target.sessionDate,
          from: { weightKg: fromWeight, reps: fromReps },
          to: { weightKg: toWeight, reps: target.reps },
        });
      });

      if (entry.changes.length === 0) {
        entry.status = "unchanged";
        continue;
      }

      const before = fingerprint(original);
      if (fingerprint(updated) !== before) {
        entry.status = "error";
        entry.reason = "Struktur-Prüfung vor dem Upload fehlgeschlagen — nichts geändert";
        continue;
      }

      if (dryRun) {
        entry.status = "dry-run";
        continue;
      }

      await client.client.put(url, updated);

      // Nachkontrolle: Garmin hat das Workout exakt in seiner Struktur behalten?
      const after = await client.client.get<WorkoutDetail>(url);
      if (fingerprint(after) !== before) {
        await client.client.put(url, original);
        entry.status = "error";
        entry.reason = "Garmin hat die Struktur verändert — Original wiederhergestellt";
        continue;
      }

      entry.status = "updated";
      result.updated += 1;
    } catch (err) {
      entry.status = "error";
      entry.reason = err instanceof Error ? err.message : String(err);
    }
  }

  return result;
}
