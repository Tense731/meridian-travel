import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createBookingRecord,
  listAllBookings,
  listCatalogSchedules,
} from "@/lib/db/repositories";
import { getAirline, getAirport } from "@/data/aviation";
import { addDaysToIsoDate } from "@/lib/format";
import type { CabinClass, FlightItinerarySlice, PassengerInput } from "@/types";

export const runtime = "nodejs";

const adminCreateBookingSchema = z.object({
  userId: z.string().optional().nullable(),
  scheduleId: z.string().min(1, "Select a flight schedule"),
  travelDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid travel date required"),
  cabinClass: z
    .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
    .default("ECONOMY"),
  status: z
    .enum(["PENDING", "CONFIRMED", "TICKETED", "CANCELLED"])
    .default("TICKETED"),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().min(6),
  passengers: z
    .array(
      z.object({
        passengerType: z.enum(["ADULT", "CHILD", "INFANT"]).default("ADULT"),
        firstName: z.string().trim().min(1),
        lastName: z.string().trim().min(1),
        dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        gender: z
          .enum(["MALE", "FEMALE", "NON_BINARY", "UNDISCLOSED"])
          .default("UNDISCLOSED"),
        nationality: z.string().trim().min(2),
        passportNumber: z.string().trim().optional(),
        passportIssuingCountry: z.string().trim().optional(),
        passportExpiry: z.string().trim().optional(),
        seatNumber: z.string().trim().optional(),
        specialAssistance: z.array(z.string()).optional().default([]),
      })
    )
    .min(1),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || undefined;
  const status = searchParams.get("status") || undefined;

  const bookings = listAllBookings({ query, status });
  return NextResponse.json({ bookings });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const body = await request.json();
    const parsed = adminCreateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid booking details.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const schedules = listCatalogSchedules(false);
    const schedule = schedules.find((s) => s.id === d.scheduleId);
    if (!schedule) {
      return NextResponse.json(
        { error: "Flight schedule not found." },
        { status: 404 }
      );
    }

    const airline = getAirline(schedule.airlineCode);
    const orig = getAirport(schedule.origin);
    const dest = getAirport(schedule.destination);
    const arrDate = addDaysToIsoDate(d.travelDate, schedule.arrivalDayOffset);

    const slice: FlightItinerarySlice = {
      sliceIndex: 0,
      label: "Outbound",
      origin: schedule.origin,
      destination: schedule.destination,
      departureAt: `${d.travelDate}T${schedule.departureTime}:00`,
      arrivalAt: `${arrDate}T${schedule.arrivalTime}:00`,
      totalDurationMinutes: schedule.durationMinutes,
      stops: 0,
      segments: [
        {
          segmentId: `${schedule.flightNumber}-${d.travelDate}`,
          airlineCode: schedule.airlineCode,
          airlineName: airline?.name ?? schedule.airlineCode,
          flightNumber: schedule.flightNumber,
          aircraft: schedule.aircraft,
          origin: schedule.origin,
          originName: orig?.name ?? schedule.origin,
          originCity: orig?.city ?? schedule.origin,
          originTerminal: schedule.originTerminal,
          destination: schedule.destination,
          destinationName: dest?.name ?? schedule.destination,
          destinationCity: dest?.city ?? schedule.destination,
          destinationTerminal: schedule.destinationTerminal,
          departureAt: `${d.travelDate}T${schedule.departureTime}:00`,
          arrivalAt: `${arrDate}T${schedule.arrivalTime}:00`,
          durationMinutes: schedule.durationMinutes,
          cabinClass: d.cabinClass as CabinClass,
        },
      ],
    };

    const unitPrice =
      d.cabinClass === "FIRST"
        ? schedule.firstPriceUsd
        : d.cabinClass === "BUSINESS"
          ? schedule.businessPriceUsd
          : d.cabinClass === "PREMIUM_ECONOMY"
            ? schedule.premiumEconomyPriceUsd
            : schedule.economyPriceUsd;

    const baseFareTotal = Math.round(
      d.passengers.reduce((sum, p) => {
        const mult =
          p.passengerType === "INFANT"
            ? 0.15
            : p.passengerType === "CHILD"
              ? 0.75
              : 1;
        return sum + unitPrice * mult;
      }, 0)
    );
    const taxesAndFeesTotal = Math.round(baseFareTotal * 0.16);
    const serviceFeeTotal = 25 * d.passengers.length;
    const grandTotal = baseFareTotal + taxesAndFeesTotal + serviceFeeTotal;

    const booking = createBookingRecord({
      userId: d.userId || null,
      status: d.status,
      issuanceNote:
        "Issued by Meridian Operations Desk. Digital booking reference and electronic itinerary.",
      tripType: "one-way",
      cabinClass: d.cabinClass as CabinClass,
      contactEmail: d.contactEmail,
      contactPhone: d.contactPhone,
      bookingMethod: "Admin Operations Desk",
      currency: "USD",
      baseFareTotal,
      taxesAndFeesTotal,
      serviceFeeTotal,
      grandTotal,
      baggage: {
        carryOnPieces:
          d.cabinClass === "BUSINESS" || d.cabinClass === "FIRST" ? 2 : 1,
        carryOnWeightKg: 10,
        checkedPieces: schedule.baggageCheckedPieces,
        checkedWeightKg: schedule.baggageCheckedKg,
        summary: `1x 10kg cabin + ${schedule.baggageCheckedPieces}x ${schedule.baggageCheckedKg}kg checked`,
      },
      conditions: {
        refundable: schedule.refundable,
        changeable: true,
        cancellationFeeUsd: 0,
        changeFeeUsd: 0,
        freeCancellationHours: 24,
        summary: "Flexible admin booking",
      },
      slices: [slice],
      passengers: d.passengers as PassengerInput[],
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    console.error("Admin create booking error:", err);
    return NextResponse.json(
      { error: "Failed to create booking." },
      { status: 500 }
    );
  }
}
