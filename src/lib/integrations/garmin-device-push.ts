import { GarminConnect } from "@gooin/garmin-connect";

// ============================================================
// Garmin-Workout auf die Uhr schicken ("An Gerät senden").
//
// Ein geändertes Workout landet NICHT von allein auf der Uhr: Garmin legt beim
// Speichern keine Nachricht für das Gerät an, die Uhr trainiert dann beliebig
// lange mit ihrer alten Kopie weiter. Garmin Connect löst das über den Knopf
// "An Gerät senden" — ein POST in die Geräte-Warteschlange. Beim nächsten Sync
// (Handy in der Nähe) lädt die Uhr das Workout darüber neu herunter.
//
// Die Nachricht enthält nur die Download-Adresse, nicht das Workout selbst:
// die Uhr bekommt immer den Stand, der beim Abholen gespeichert ist.
// Der Endpunkt ist undokumentiert; Body wie in Garmin Connect Web.
// ============================================================

const API = "https://connectapi.garmin.com";
const MESSAGES_URL = `${API}/device-service/devicemessage/messages`;
const DEVICES_URL = `${API}/device-service/deviceregistration/devices`;

export type Watch = { deviceId: number; name: string; fileType: string };

type RegisteredDevice = {
  deviceId: number;
  productDisplayName?: string | null;
  deviceStatus?: string | null;
  workoutCapable?: boolean;
  strengthWorkoutCapable?: boolean;
  workoutFileType?: string | null;
};

type DeviceMessages = {
  messages?: Array<{
    deviceId: number;
    messageType?: string;
    metaData?: { metaDataId?: number | null } | null;
  }>;
};

// Alle aktiven Geräte, die Kraft-Workouts verstehen — ein Brustgurt ist auch
// ein registriertes Gerät, kann aber keine Workouts empfangen.
export async function getStrengthWatches(client: GarminConnect): Promise<Watch[]> {
  const devices = await client.client.get<RegisteredDevice[]>(DEVICES_URL);
  return devices
    .filter(
      (d) =>
        d.workoutCapable === true &&
        d.strengthWorkoutCapable === true &&
        d.deviceStatus === "active",
    )
    .map((d) => ({
      deviceId: d.deviceId,
      name: d.productDisplayName ?? String(d.deviceId),
      fileType: d.workoutFileType ?? "FIT",
    }));
}

// Stellt sicher, dass für jede Uhr eine Nachricht zu diesem Workout wartet.
// Liegt schon eine in der Warteschlange, kommt keine zweite dazu.
export async function queueWorkoutForWatches(
  client: GarminConnect,
  watches: Watch[],
  workout: { workoutId: number; workoutName: string },
): Promise<void> {
  const queue = await client.client.get<DeviceMessages>(MESSAGES_URL);
  const waiting = new Set(
    (queue.messages ?? [])
      .filter(
        (m) =>
          m.messageType === "workouts" &&
          m.metaData?.metaDataId === workout.workoutId,
      )
      .map((m) => m.deviceId),
  );
  const missing = watches.filter((w) => !waiting.has(w.deviceId));
  if (missing.length === 0) return;

  await client.client.post(
    MESSAGES_URL,
    missing.map((w) => ({
      deviceId: w.deviceId,
      messageUrl: `workout-service/workout/${w.fileType}/${workout.workoutId}`,
      messageType: "workouts",
      groupName: null,
      messageName: workout.workoutName,
      priority: 1,
      fileType: w.fileType,
      metaDataId: workout.workoutId,
    })),
  );
}
