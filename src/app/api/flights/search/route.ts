import { NextResponse } from "next/server";
import { z } from "zod";
import { searchSimulatedFlights } from "@/lib/simulation/flight-search";
import type { CabinClass, FlightSearchParams, TripType } from "@/types";

export const runtime = "nodejs";

const segmentSchema = z.object({
  origin: z.string().trim().length(3),
  destination: z.string().trim().length(3),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const searchSchema = z.object({
  tripType: z.enum(["round-trip", "one-way", "multi-city"]).default("round-trip"),
  origin: z.string().trim().length(3).optional().default("JFK"),
  destination: z.string().trim().length(3).optional().default("LHR"),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  segments: z.array(segmentSchema).max(4).optional(),
  adults: z.coerce.number().int().min(1).max(9).default(1),
  children: z.coerce.number().int().min(0).max(8).default(0),
  infants: z.coerce.number().int().min(0).max(4).default(0),
  cabinClass: z
    .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
    .default("ECONOMY"),
  nonStop: z.coerce.boolean().optional().default(false),
  currency: z.string().trim().length(3).optional().default("USD"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = searchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid flight search parameters",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.infants > d.adults) {
      return NextResponse.json(
        { error: "Infants cannot outnumber accompanying adults." },
        { status: 400 }
      );
    }

    if (
      d.tripType !== "multi-city" &&
      d.origin.toUpperCase() === d.destination.toUpperCase()
    ) {
      return NextResponse.json(
        { error: "Departure and destination airports must be different." },
        { status: 400 }
      );
    }

    const departureDate =
      d.departureDate ||
      d.segments?.[0]?.departureDate ||
      new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

    const searchParams: FlightSearchParams = {
      tripType: d.tripType as TripType,
      origin: d.origin.toUpperCase(),
      destination: d.destination.toUpperCase(),
      departureDate,
      returnDate: d.returnDate || undefined,
      segments: d.segments,
      adults: d.adults,
      children: d.children,
      infants: d.infants,
      cabinClass: d.cabinClass as CabinClass,
      nonStop: d.nonStop,
      currency: d.currency.toUpperCase(),
    };

    const result = searchSimulatedFlights(searchParams);
    return NextResponse.json({
      ...result,
      searchParams,
    });
  } catch (err) {
    console.error("Flight search error:", err);
    return NextResponse.json(
      { error: "Failed to search flights. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  let segments = undefined;
  const rawSegments = searchParams.get("segments");
  if (rawSegments) {
    try {
      segments = JSON.parse(rawSegments);
    } catch {
      return NextResponse.json(
        { error: "Malformed multi-city segments parameter." },
        { status: 400 }
      );
    }
  }

  const body = {
    tripType: searchParams.get("tripType") || "round-trip",
    origin: searchParams.get("origin") || "JFK",
    destination: searchParams.get("destination") || "LHR",
    departureDate: searchParams.get("departureDate") || undefined,
    returnDate: searchParams.get("returnDate") || undefined,
    segments,
    adults: searchParams.get("adults") || "1",
    children: searchParams.get("children") || "0",
    infants: searchParams.get("infants") || "0",
    cabinClass: searchParams.get("cabinClass") || "ECONOMY",
    nonStop: searchParams.get("nonStop") === "true",
    currency: searchParams.get("currency") || "USD",
  };

  const syntheticRequest = new Request(request.url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return POST(syntheticRequest);
}
