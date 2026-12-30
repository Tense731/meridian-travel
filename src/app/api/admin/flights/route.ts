import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listCatalogSchedules } from "@/lib/db/repositories";
import { generateId } from "@/lib/security/crypto";

export const runtime = "nodejs";

const scheduleSchema = z.object({
  airlineCode: z.string().trim().min(2).max(3),
  flightNumber: z.string().trim().min(3).max(10),
  origin: z.string().trim().length(3),
  destination: z.string().trim().length(3),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/),
  arrivalTime: z.string().regex(/^\d{2}:\d{2}$/),
  arrivalDayOffset: z.coerce.number().int().min(0).max(2).default(0),
  durationMinutes: z.coerce.number().int().min(30).max(1500),
  aircraft: z.string().trim().min(2).max(80),
  originTerminal: z.string().trim().max(24).default("T1"),
  destinationTerminal: z.string().trim().max(24).default("T1"),
  economyPriceUsd: z.coerce.number().min(50).max(25000),
  premiumEconomyPriceUsd: z.coerce.number().min(80).max(35000),
  businessPriceUsd: z.coerce.number().min(150).max(50000),
  firstPriceUsd: z.coerce.number().min(250).max(80000),
  seatsAvailable: z.coerce.number().int().min(0).max(400).default(16),
  baggageCheckedPieces: z.coerce.number().int().min(0).max(4).default(1),
  baggageCheckedKg: z.coerce.number().int().min(15).max(32).default(23),
  refundable: z.coerce.boolean().default(true),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return NextResponse.json({ flights: listCatalogSchedules(false) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await request.json();
    const parsed = scheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid flight schedule fields.", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    const id = generateId("sch");
    const now = new Date().toISOString();

    db.prepare(
      `
      INSERT INTO flight_schedules (
        id, airline_code, flight_number, origin, destination,
        departure_time, arrival_time, arrival_day_offset, duration_minutes,
        aircraft, origin_terminal, destination_terminal,
        economy_price_usd, premium_economy_price_usd, business_price_usd, first_price_usd,
        seats_available, baggage_checked_pieces, baggage_checked_kg, refundable, active, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `
    ).run(
      id,
      d.airlineCode.toUpperCase(),
      d.flightNumber.replace(/\s+/g, "").toUpperCase(),
      d.origin.toUpperCase(),
      d.destination.toUpperCase(),
      d.departureTime,
      d.arrivalTime,
      d.arrivalDayOffset,
      d.durationMinutes,
      d.aircraft,
      d.originTerminal,
      d.destinationTerminal,
      d.economyPriceUsd,
      d.premiumEconomyPriceUsd,
      d.businessPriceUsd,
      d.firstPriceUsd,
      d.seatsAvailable,
      d.baggageCheckedPieces,
      d.baggageCheckedKg,
      d.refundable ? 1 : 0,
      now
    );

    return NextResponse.json({ flights: listCatalogSchedules(false) }, { status: 201 });
  } catch (err) {
    console.error("Admin create flight error:", err);
    return NextResponse.json(
      { error: "Could not create flight schedule (flight number may already exist)." },
      { status: 400 }
    );
  }
}
