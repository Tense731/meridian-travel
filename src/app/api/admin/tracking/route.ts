import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listTrackingRecords } from "@/lib/db/repositories";
import { generateId } from "@/lib/security/crypto";
import { computeSimulatedTelemetry } from "@/lib/simulation/tracking-engine";
import { addMinutesToIso } from "@/lib/format";

export const runtime = "nodejs";

const createTrackingSchema = z.object({
  airlineCode: z.string().trim().min(2).max(3),
  flightNumber: z.string().trim().min(3).max(12),
  flightDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  origin: z.string().trim().length(3),
  destination: z.string().trim().length(3),
  aircraft: z.string().trim().min(2).max(80).default("Boeing 787-9 Dreamliner"),
  durationMinutes: z.coerce.number().int().min(45).max(1200).default(420),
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
    .default("SCHEDULED"),
  scheduledDeparture: z.string().min(10),
  actualDeparture: z.string().optional().nullable(),
  scheduledArrival: z.string().optional(),
  delayMinutes: z.coerce.number().int().min(0).max(1440).default(0),
  delayReason: z.string().trim().max(240).optional().nullable(),
  departureTerminal: z.string().trim().max(24).optional().nullable(),
  departureGate: z.string().trim().max(16).optional().nullable(),
  arrivalTerminal: z.string().trim().max(24).optional().nullable(),
  arrivalGate: z.string().trim().max(16).optional().nullable(),
  baggageClaim: z.string().trim().max(32).optional().nullable(),
  progressPercent: z.coerce.number().min(0).max(100).default(0),
  simAutoAdvance: z.boolean().optional().default(true),
  simSpeedMultiplier: z.coerce.number().min(0).max(500).optional().default(60),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({ records: listTrackingRecords() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await request.json();
    const parsed = createTrackingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid flight tracking record.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    const id = generateId("trk");
    const now = new Date().toISOString();

    const schedArr =
      d.scheduledArrival ||
      addMinutesToIso(d.scheduledDeparture, d.durationMinutes);
    const actualDep =
      d.actualDeparture ||
      (d.status === "DEPARTED" ||
      d.status === "IN_FLIGHT" ||
      d.status === "LANDED" ||
      d.status === "ARRIVED"
        ? d.scheduledDeparture
        : null);

    const telemetry = computeSimulatedTelemetry({
      origin: d.origin.toUpperCase(),
      destination: d.destination.toUpperCase(),
      aircraft: d.aircraft,
      status: d.status,
      progressExact: d.progressPercent,
      durationMinutes: d.durationMinutes,
      delayMinutes: d.delayMinutes,
      scheduledDeparture: d.scheduledDeparture,
      scheduledArrival: schedArr,
      actualDeparture: actualDep,
    });

    db.prepare(
      `
      INSERT INTO flight_tracking_records (
        id, airline_code, flight_number, flight_date, origin, destination, aircraft,
        status, source_mode, duration_minutes, scheduled_departure, actual_departure,
        scheduled_arrival, estimated_arrival, actual_arrival, delay_minutes, delay_reason,
        departure_terminal, departure_gate, arrival_terminal, arrival_gate, baggage_claim,
        progress_percent, progress_exact, sim_auto_advance, sim_speed_multiplier,
        sim_last_tick_at, sim_phase_elapsed_sec, current_lat, current_lon,
        altitude_feet, ground_speed_knots, heading_degrees, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SIMULATION', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      d.airlineCode.toUpperCase(),
      d.flightNumber.replace(/\s+/g, "").toUpperCase(),
      d.flightDate,
      d.origin.toUpperCase(),
      d.destination.toUpperCase(),
      d.aircraft,
      d.status,
      d.durationMinutes,
      d.scheduledDeparture,
      actualDep,
      schedArr,
      telemetry.estimatedArrival,
      d.status === "ARRIVED" ? telemetry.estimatedArrival : null,
      d.delayMinutes,
      d.delayReason || null,
      d.departureTerminal || null,
      d.departureGate || null,
      d.arrivalTerminal || null,
      d.arrivalGate || null,
      d.baggageClaim || null,
      Math.round(d.progressPercent),
      d.progressPercent,
      d.simAutoAdvance ? 1 : 0,
      d.simSpeedMultiplier,
      now,
      telemetry.currentLat,
      telemetry.currentLon,
      telemetry.altitudeFeet,
      telemetry.groundSpeedKnots,
      telemetry.headingDegrees,
      now
    );

    return NextResponse.json(
      { records: listTrackingRecords() },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create tracking error:", err);
    return NextResponse.json(
      {
        error:
          "Could not create tracking record (duplicate flight number & date).",
      },
      { status: 400 }
    );
  }
}
