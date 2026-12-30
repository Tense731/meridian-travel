import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listTrackingRecords } from "@/lib/db/repositories";
import { addMinutesToIso } from "@/lib/format";
import {
  computeSimulatedTelemetry,
  type RawTrackingRow,
} from "@/lib/simulation/tracking-engine";
import type { FlightOperationalStatus } from "@/types";

export const runtime = "nodejs";

const patchTrackingSchema = z.object({
  status: z
    .enum([
      "SCHEDULED",
      "BOARDING",
      "DEPARTED",
      "IN_FLIGHT",
      "DELAYED",
      "LANDED",
      "ARRIVED",
      "CANCELLED",
    ])
    .optional(),
  action: z.enum(["reset", "simulate_delay", "advance_phase"]).optional(),
  aircraft: z.string().trim().min(2).max(80).optional(),
  durationMinutes: z.coerce.number().int().min(45).max(1200).optional(),
  actualDeparture: z.string().optional().nullable(),
  delayMinutes: z.coerce.number().int().min(0).max(1440).optional(),
  delayReason: z.string().trim().max(240).optional().nullable(),
  departureTerminal: z.string().trim().max(24).optional().nullable(),
  departureGate: z.string().trim().max(16).optional().nullable(),
  arrivalTerminal: z.string().trim().max(24).optional().nullable(),
  arrivalGate: z.string().trim().max(16).optional().nullable(),
  baggageClaim: z.string().trim().max(32).optional().nullable(),
  progressPercent: z.coerce.number().min(0).max(100).optional(),
  simAutoAdvance: z.boolean().optional(),
  simSpeedMultiplier: z.coerce.number().min(0).max(500).optional(),
});

const PHASE_ORDER: FlightOperationalStatus[] = [
  "SCHEDULED",
  "BOARDING",
  "DEPARTED",
  "IN_FLIGHT",
  "LANDED",
  "ARRIVED",
];

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM flight_tracking_records WHERE id = ?")
    .get(id) as unknown as RawTrackingRow | undefined;

  if (!existing) {
    return NextResponse.json(
      { error: "Tracking record not found" },
      { status: 404 }
    );
  }

  const body = await request.json();
  const parsed = patchTrackingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tracking update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const now = new Date().toISOString();

  let status: FlightOperationalStatus = d.status ?? existing.status;
  let progressExact =
    d.progressPercent !== undefined
      ? d.progressPercent
      : Number(existing.progress_exact ?? existing.progress_percent ?? 0);
  let delayMinutes =
    d.delayMinutes !== undefined ? d.delayMinutes : existing.delay_minutes;
  let delayReason =
    d.delayReason !== undefined ? d.delayReason || null : existing.delay_reason;
  let simAutoAdvance =
    d.simAutoAdvance !== undefined
      ? d.simAutoAdvance
        ? 1
        : 0
      : existing.sim_auto_advance;
  let simSpeedMultiplier =
    d.simSpeedMultiplier !== undefined
      ? d.simSpeedMultiplier
      : existing.sim_speed_multiplier;
  let actualDeparture =
    d.actualDeparture !== undefined
      ? d.actualDeparture || null
      : existing.actual_departure;
  let actualArrival = existing.actual_arrival;
  const aircraft = d.aircraft ?? existing.aircraft;
  const durationMinutes = d.durationMinutes ?? existing.duration_minutes ?? 420;

  // Handle convenient simulation control actions
  if (d.action === "reset") {
    status = "SCHEDULED";
    progressExact = 0;
    delayMinutes = 0;
    delayReason = null;
    actualDeparture = null;
    actualArrival = null;
    simAutoAdvance = 1;
    if (simSpeedMultiplier <= 0) simSpeedMultiplier = 60;
  } else if (d.action === "simulate_delay") {
    status = "DELAYED";
    delayMinutes = Math.max(30, delayMinutes + 30);
    delayReason =
      delayReason || "Air traffic control flow delay (+30 min)";
  } else if (d.action === "advance_phase") {
    const idx = PHASE_ORDER.indexOf(status);
    const nextStatus =
      idx === -1
        ? "BOARDING"
        : PHASE_ORDER[Math.min(PHASE_ORDER.length - 1, idx + 1)];
    status = nextStatus;
    if (nextStatus === "SCHEDULED" || nextStatus === "BOARDING") {
      progressExact = 0;
    } else if (nextStatus === "DEPARTED") {
      progressExact = 4;
      actualDeparture =
        actualDeparture ||
        addMinutesToIso(existing.scheduled_departure, delayMinutes);
    } else if (nextStatus === "IN_FLIGHT") {
      progressExact = Math.max(progressExact, 35);
      actualDeparture =
        actualDeparture ||
        addMinutesToIso(existing.scheduled_departure, delayMinutes);
    } else if (nextStatus === "LANDED") {
      progressExact = 97;
    } else if (nextStatus === "ARRIVED") {
      progressExact = 100;
    }
  } else {
    // Keep progress & status logically aligned when admin edits either directly
    if (d.status === "SCHEDULED" || d.status === "BOARDING" || d.status === "CANCELLED") {
      if (d.progressPercent === undefined) progressExact = 0;
      if (d.status === "CANCELLED") simAutoAdvance = 0;
    } else if (d.status === "DEPARTED" && progressExact < 1) {
      progressExact = 3;
      actualDeparture =
        actualDeparture ||
        addMinutesToIso(existing.scheduled_departure, delayMinutes);
    } else if (d.status === "IN_FLIGHT" && (progressExact < 8 || progressExact >= 96)) {
      progressExact = 30;
      actualDeparture =
        actualDeparture ||
        addMinutesToIso(existing.scheduled_departure, delayMinutes);
    } else if (d.status === "LANDED" && progressExact < 96) {
      progressExact = 97;
    } else if (d.status === "ARRIVED") {
      progressExact = 100;
    } else if (d.progressPercent !== undefined && d.status === undefined) {
      // Infer phase cleanly from slider drag
      if (progressExact >= 100) status = "ARRIVED";
      else if (progressExact >= 96) status = "LANDED";
      else if (progressExact >= 8) status = "IN_FLIGHT";
      else if (progressExact >= 1) status = "DEPARTED";
      else status = "BOARDING";
    }
  }

  const telemetry = computeSimulatedTelemetry({
    origin: existing.origin,
    destination: existing.destination,
    aircraft,
    status,
    progressExact,
    durationMinutes,
    delayMinutes,
    scheduledDeparture: existing.scheduled_departure,
    scheduledArrival: existing.scheduled_arrival,
    actualDeparture,
  });

  if (status === "ARRIVED" && !actualArrival) {
    actualArrival = telemetry.estimatedArrival;
  } else if (status !== "ARRIVED") {
    actualArrival = null;
  }

  db.prepare(
    `
    UPDATE flight_tracking_records
    SET status = ?,
        aircraft = ?,
        duration_minutes = ?,
        actual_departure = ?,
        estimated_arrival = ?,
        actual_arrival = ?,
        delay_minutes = ?,
        delay_reason = ?,
        departure_terminal = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE departure_terminal END,
        departure_gate = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE departure_gate END,
        arrival_terminal = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE arrival_terminal END,
        arrival_gate = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE arrival_gate END,
        baggage_claim = CASE WHEN ? IS NOT NULL THEN NULLIF(?, '') ELSE baggage_claim END,
        progress_percent = ?,
        progress_exact = ?,
        sim_auto_advance = ?,
        sim_speed_multiplier = ?,
        sim_last_tick_at = ?,
        sim_phase_elapsed_sec = 0,
        current_lat = ?,
        current_lon = ?,
        altitude_feet = ?,
        ground_speed_knots = ?,
        heading_degrees = ?,
        updated_at = ?
    WHERE id = ?
  `
  ).run(
    status,
    aircraft,
    durationMinutes,
    actualDeparture,
    telemetry.estimatedArrival,
    actualArrival,
    delayMinutes,
    delayReason,
    d.departureTerminal !== undefined ? d.departureTerminal ?? "" : null,
    d.departureTerminal !== undefined ? d.departureTerminal ?? "" : null,
    d.departureGate !== undefined ? d.departureGate ?? "" : null,
    d.departureGate !== undefined ? d.departureGate ?? "" : null,
    d.arrivalTerminal !== undefined ? d.arrivalTerminal ?? "" : null,
    d.arrivalTerminal !== undefined ? d.arrivalTerminal ?? "" : null,
    d.arrivalGate !== undefined ? d.arrivalGate ?? "" : null,
    d.arrivalGate !== undefined ? d.arrivalGate ?? "" : null,
    d.baggageClaim !== undefined ? d.baggageClaim ?? "" : null,
    d.baggageClaim !== undefined ? d.baggageClaim ?? "" : null,
    Math.round(progressExact),
    Number(progressExact.toFixed(3)),
    simAutoAdvance,
    simSpeedMultiplier,
    now,
    telemetry.currentLat,
    telemetry.currentLon,
    telemetry.altitudeFeet,
    telemetry.groundSpeedKnots,
    telemetry.headingDegrees,
    now,
    id
  );

  return NextResponse.json({ records: listTrackingRecords() });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const db = getDb();
  db.prepare("DELETE FROM flight_tracking_records WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
