# Gym-Standort pro Training: Machbarkeit

> Status: Analyse, noch nicht umgesetzt. Stand 2026-11-25.

## Ziel

Neben jedem Krafttraining (Kalender, Workout-Cards, Session-Detail) soll stehen, in
welchem Gym es absolviert wurde.

## 1. Liefert Garmin Standortdaten?

**Nein, nicht für Krafttrainings.** Geprüft an den letzten sechs echten
`strength_training`-Aktivitäten, sowohl in der Aktivitätsliste als auch im
Detail-Endpoint (`activity-service/activity/{id}`):

| Feld | Lauf | Krafttraining |
|---|---|---|
| `startLatitude` / `startLongitude` | ✅ vorhanden | ❌ fehlt |
| `endLatitude` / `endLongitude` | ✅ | ❌ |
| `locationName` (Ortsname, den Garmin aus GPS ableitet) | ✅ | ❌ |
| `hasPolyline` | `true` | `false` |
| `deviceId`, `timeZoneId` | ✅ | ✅ (hilft nicht) |

Der Grund: Das Krafttraining-Profil auf der Uhr ist ein Indoor-Profil und startet kein
GPS. Garmin hat also gar keine Position, die es speichern könnte. Mit Workaround (GPS
für das Profil erzwingen, falls die Uhr das zulässt) wäre der Fix in Gebäuden
unzuverlässig, und er kostet Akku. Das ist keine sinnvolle Basis.

**Fazit:** Garmin fällt als Quelle aus. Der Standort muss aus HealthOS selbst oder
von einem anderen Gerät kommen.

## 2. Alternativen

### A. Manuelle Auswahl mit smartem Default (empfohlen)

Eine kleine Gym-Liste in HealthOS. Jede Session bekommt ein Gym, vorbelegt mit einer
Schätzung, die man im Session-Logger mit einem Tipp korrigieren kann.

Der Default kommt aus der eigenen Historie, ohne externe Daten:

1. Gab es schon Sessions zur selben Wochentag-/Tageszeit-Kombination, wird das dort
   häufigste Gym genommen. Beispiel: Mittags unter der Woche ist es meist das Gym in
   Uni-Nähe, abends das Gym bei der Wohnung.
2. Sonst das zuletzt benutzte Gym dieser Einheit (Push/Pull).
3. Sonst das zuletzt benutzte Gym überhaupt.

Die Startzeit der Aktivität liefert Garmin (`startTimeLocal`). Für die Heuristik
reicht das.

- **Pro:** keine neue Abhängigkeit, funktioniert auch rückwirkend, keine
  Standortdaten nötig (gut für ein öffentliches Repo), passt zur
  Single-User-Architektur.
- **Contra:** Wenn die Schätzung falsch liegt, braucht es einen Tipp.
- **Aufwand:** klein, etwa ein halber Tag.

### B. Automatisch per iOS-Kurzbefehl (optional, baut auf A auf)

Eine iOS-Automation „Ankommen bei <Gym-Adresse>“ schickt beim Betreten des Gyms
einen Request an HealthOS, z.B. `POST /api/gym-checkin` mit Gym-ID und Zeitstempel.
Seit iOS 17 laufen solche Automationen ohne Rückfrage. Beim nächsten Garmin-Sync wird
jede Krafteinheit dem Check-in zugeordnet, der zeitlich am nächsten davor liegt
(z.B. innerhalb von 2 Stunden). Ohne passenden Check-in greift der Default aus A.

- **Pro:** im Alltag voll automatisch, und es werden nur Gym-IDs gespeichert, keine
  Koordinaten.
- **Contra:** braucht eine neue öffentliche Route mit eigenem Token (ähnlich
  `CRON_SECRET`), der Proxy lässt `/api/*` durch. Pro Gym muss eine Automation
  eingerichtet werden. Geofencing ist in Gebäuden ab und zu ungenau.
- **Aufwand:** mittel, A plus etwa ein halber Tag.

### C. Check-in-Historie des Gym-Anbieters

Falls die Gyms über einen Anbieter mit Check-in-Historie laufen (Urban Sports Club,
Gym-App mit QR-Check-in, …), lässt sich das Gym über den Zeitstempel zuordnen. Das
ist genau, wenn es den Anbieter gibt, hängt aber an einer externen, oft inoffiziellen
API. Nur sinnvoll, wenn ohnehin jedes Mal eingecheckt wird.

### D. Verworfen

- **Garmin-Aktivitätsname/-beschreibung:** Die Aktivität heißt wie das Workout
  („Push“). Auf diesen Namen stützt sich die Zuordnung zur Einheit
  (`matchTemplateByName`), umbenennen würde sie kaputt machen. Eine Beschreibung
  müsste man pro Training von Hand in Garmin Connect nachtragen, das ist mehr Aufwand
  als Variante A.
- **Separate Garmin-Workouts pro Gym** („Push – Gym X“): Das würde die Workouts
  verdoppeln und die Progression (Gewicht/Reps fließen ins gleichnamige Workout)
  verkomplizieren.
- **Google-Maps-Zeitachse / Apple-Health-Standort:** Die Zeitachse liegt inzwischen
  nur noch auf dem Gerät, und Apple Health speichert für Garmin-Workouts keine
  Route. Es gibt keinen praktikablen Export.

## 3. Umsetzungsskizze für A

**Schema** (neue Migration über `npm run db:generate`):

```ts
// schema.ts
export const gyms = sqliteTable("gyms", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  shortName: text("short_name"),          // für Badges, z.B. "UNI"
  color: text("color"),                   // Badge-Farbe
  archived: integer("archived", { mode: "boolean" }).notNull().default(false),
});

// workout_sessions: neue nullable Spalte
gymId: integer("gym_id").references(() => gyms.id, { onDelete: "set null" }),
```

**Queries** (`queries.ts`, alles über `getDb()`): `getAllGyms`, `createGym`,
`updateGym`, `setSessionGym(sessionId, gymId)`, `suggestGymForSession(templateId,
startTimeLocal)`.

**Import:** `syncGarminStrength` setzt beim Neu-Import `gymId =
suggestGymForSession(...)`. Bestehende Sessions bleiben `null`, bis man sie einmal
setzt. Optional lässt sich das per Skript rückwirkend über dieselbe Heuristik füllen.

**UI:**
- Session-Detail (`hypertrophy/[slug]/[date]`): Gym-Chip mit Dropdown, ein Tipp zum
  Ändern
- `Calendar`, `MetaCalendar`, `WorkoutCards`, `GymCards`: kleines Badge (`shortName`
  in Gym-Farbe)
- Gyms verwalten: im bestehenden „Übungen verwalten“-Bereich oder im SettingsMenu

**Demo-Modus:** `dataset.ts` bekommt zwei fiktive Gyms und verteilt sie
deterministisch auf die Demo-Sessions. Keine echten Gym-Namen ins Repo.

**Datenschutz:** Gespeichert werden nur selbst vergebene Gym-Namen, keine
Koordinaten. Bei Variante B gilt dasselbe: Die Geofence lebt auf dem iPhone,
HealthOS sieht nur die Gym-ID.
