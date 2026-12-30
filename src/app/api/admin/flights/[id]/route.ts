import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listCatalogSchedules } from "@/lib/db/repositories";

export const runtime = "nodejs";

const patchFlightSchema = z.object({
  airlineCode: z.string().trim().min(2).max(3).optional(),
  flightNumber: z.string().trim().min(3).max(10).optional(),
  origin: z.string().trim().length(3).optional(),
  destination: z.string().trim().length(3).optional(),
  aircraft: z.string().trim().min(2).max(80).optional(),
  originTerminal: z.string().trim().max(24).optional(),
  destinationTerminal: z.string().trim().max(24).optional(),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  arrivalTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  arrivalDayOffset: z.coerce.number().int().min(0).max(2).optional(),
  durationMinutes: z.coerce.number().int().min(30).max(1500).optional(),
  economyPriceUsd: z.coerce.number().min(50).optional(),
  premiumEconomyPriceUsd: z.coerce.number().min(80).optional(),
  businessPriceUsd: z.coerce.number().min(100).optional(),
  firstPriceUsd: z.coerce.number().min(200).optional(),
  seatsAvailable: z.coerce.number().int().min(0).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchFlightSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid flight update" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = getDb();
  const res = db
    .prepare(
      `
      UPDATE flight_schedules
      SET airline_code = COALESCE(?, airline_code),
          flight_number = COALESCE(?, flight_number),
          origin = COALESCE(?, origin),
          destination = COALESCE(?, destination),
          aircraft = COALESCE(?, aircraft),
          origin_terminal = COALESCE(?, origin_terminal),
          destination_terminal = COALESCE(?, destination_terminal),
          departure_time = COALESCE(?, departure_time),
          arrival_time = COALESCE(?, arrival_time),
          arrival_day_offset = COALESCE(?, arrival_day_offset),
          duration_minutes = COALESCE(?, duration_minutes),
          economy_price_usd = COALESCE(?, economy_price_usd),
          premium_economy_price_usd = COALESCE(?, premium_economy_price_usd),
          business_price_usd = COALESCE(?, business_price_usd),
          first_price_usd = COALESCE(?, first_price_usd),
          seats_available = COALESCE(?, seats_available),
          active = COALESCE(?, active)
      WHERE id = ?
    `
    )
    .run(
      d.airlineCode?.toUpperCase() ?? null,
      d.flightNumber?.replace(/\s+/g, "").toUpperCase() ?? null,
      d.origin?.toUpperCase() ?? null,
      d.destination?.toUpperCase() ?? null,
      d.aircraft ?? null,
      d.originTerminal ?? null,
      d.destinationTerminal ?? null,
      d.departureTime ?? null,
      d.arrivalTime ?? null,
      d.arrivalDayOffset ?? null,
      d.durationMinutes ?? null,
      d.economyPriceUsd ?? null,
      d.premiumEconomyPriceUsd ?? null,
      d.businessPriceUsd ?? null,
      d.firstPriceUsd ?? null,
      d.seatsAvailable ?? null,
      d.active !== undefined ? (d.active ? 1 : 0) : null,
      id
    );

  if (res.changes === 0) {
    return NextResponse.json(
      { error: "Flight schedule not found" },
      { status: 404 }
    );
  }

  return NextResponse.json({ flights: listCatalogSchedules(false) });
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
  db.prepare("DELETE FROM flight_schedules WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
