import { timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

import { upsertWeightEntry } from "@/lib/db/queries";
import { todayBerlinISO } from "@/lib/utils/date";

// Gewichts-Eingang für den iOS-Kurzbefehl („Gewicht loggen").
//
// POST mit `Authorization: Bearer ${WEIGHT_INGEST_TOKEN}` und JSON-Body
// `{ "weight": 78.4, "date"?: "YYYY-MM-DD" }`. Ohne `date` zählt der heutige
// Tag in Europe/Berlin — nicht UTC, sonst landet ein Eintrag kurz nach
// Mitternacht am Vortag. Ein zweiter Eintrag am selben Tag überschreibt den
// ersten (Upsert auf `date`).
//
// Der Proxy lässt /api/* ohne Login durch, deshalb schützt sich die Route
// selbst. Bewusst ein eigener Token statt CRON_SECRET: Er liegt im Kurzbefehl
// auf dem Handy und soll im Fall eines Leaks nicht auch die Syncs auslösen.
// Der Kurzbefehl schickt kein Demo-Cookie, `getDb()` liefert also immer die
// echte DB.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIN_KG = 30;
const MAX_KG = 250;

function isAuthorized(header: string | null, token: string): boolean {
  if (!header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${token}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export async function POST(request: NextRequest) {
  const token = process.env.WEIGHT_INGEST_TOKEN;
  if (!token) {
    return Response.json(
      { ok: false, error: "WEIGHT_INGEST_TOKEN nicht konfiguriert" },
      { status: 500 },
    );
  }
  if (!isAuthorized(request.headers.get("authorization"), token)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Body muss JSON sein" },
      { status: 400 },
    );
  }
  const { weight, date } = (body ?? {}) as { weight?: unknown; date?: unknown };

  // Kurzbefehle schicken Zahlen je nach Region auch als Text mit Komma.
  const kg =
    typeof weight === "number"
      ? weight
      : typeof weight === "string"
        ? Number(weight.trim().replace(",", "."))
        : NaN;
  if (!Number.isFinite(kg) || kg < MIN_KG || kg > MAX_KG) {
    return Response.json(
      { ok: false, error: `weight muss zwischen ${MIN_KG} und ${MAX_KG} kg liegen` },
      { status: 400 },
    );
  }

  let day = todayBerlinISO();
  if (date !== undefined && date !== null && date !== "") {
    if (typeof date !== "string" || !isValidIsoDate(date)) {
      return Response.json(
        { ok: false, error: "date muss YYYY-MM-DD sein" },
        { status: 400 },
      );
    }
    day = date;
  }

  const weightKg = Math.round(kg * 100) / 100;
  const row = await upsertWeightEntry({ date: day, weightKg, source: "manual" });

  revalidatePath("/");
  revalidatePath("/weight");
  revalidatePath("/weight/entries");

  return Response.json({ ok: true, date: row.date, weightKg: row.weightKg });
}
