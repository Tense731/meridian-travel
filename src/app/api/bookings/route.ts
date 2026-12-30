import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createBookingRecord,
  listAllBookings,
  listBookingsForUser,
} from "@/lib/db/repositories";
import type { FlightOffer, PassengerInput, TripType } from "@/types";

export const runtime = "nodejs";

const passengerSchema = z.object({
  passengerType: z.enum(["ADULT", "CHILD", "INFANT"]),
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date of birth required"),
  gender: z.enum(["MALE", "FEMALE", "NON_BINARY", "UNDISCLOSED"]),
  nationality: z.string().trim().min(2, "Nationality is required").max(80),
  passportNumber: z.string().trim().max(30).optional().or(z.literal("")),
  passportIssuingCountry: z.string().trim().max(80).optional().or(z.literal("")),
  passportExpiry: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(35).optional().or(z.literal("")),
  seatPreference: z
    .enum(["WINDOW", "AISLE", "EXTRA_LEGROOM", "NONE"])
    .optional()
    .default("NONE"),
  seatNumber: z.string().trim().max(8).optional(),
  specialAssistance: z.array(z.string()).optional().default([]),
  specialAssistanceNotes: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal("")),
});

const createBookingSchema = z.object({
  offer: z.custom<FlightOffer>((val) => {
    const o = val as FlightOffer;
    return Boolean(
      o && o.id && Array.isArray(o.slices) && o.slices.length > 0 && o.pricing
    );
  }, "A valid flight offer is required"),
  tripType: z.enum(["round-trip", "one-way", "multi-city"]).default("round-trip"),
  contactEmail: z.string().trim().email("Valid contact email is required"),
  contactPhone: z
    .string()
    .trim()
    .min(6, "Valid contact phone number is required")
    .max(35),
  passengers: z
    .array(passengerSchema)
    .min(1, "At least one passenger is required")
    .max(9),
  bookingMode: z
    .enum(["INSTANT_CONFIRM", "HOLD_PENDING"])
    .optional()
    .default("INSTANT_CONFIRM"),
  currency: z.string().trim().length(3).optional().default("USD"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }
  const bookings =
    user.role === "ADMIN" ? listAllBookings() : listBookingsForUser(user.id);
  return NextResponse.json({ bookings });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please review your booking and passenger details.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      offer,
      tripType,
      contactEmail,
      contactPhone,
      passengers,
      bookingMode,
      currency,
    } = parsed.data;

    // Validate passport expiry against first flight departure date
    const firstDeparture = offer.slices[0]?.departureAt?.slice(0, 10) || "";
    for (const pax of passengers) {
      if (
        pax.passportExpiry &&
        firstDeparture &&
        pax.passportExpiry <= firstDeparture
      ) {
        return NextResponse.json(
          {
            error: `Passport for ${pax.firstName} ${pax.lastName} expires before the travel date (${firstDeparture}).`,
          },
          { status: 400 }
        );
      }
    }

    const user = await getCurrentUser();
    const isHold = bookingMode === "HOLD_PENDING";

    const booking = createBookingRecord({
      userId: user?.id ?? null,
      status: isHold ? "PENDING" : "TICKETED",
      tripType: tripType as TripType,
      cabinClass: offer.cabinClass,
      contactEmail,
      contactPhone,
      bookingMethod: isHold
        ? "Hold Reservation"
        : "Instant Digital Ticket",
      currency: currency.toUpperCase(),
      baseFareTotal: offer.pricing.baseFareTotal,
      taxesAndFeesTotal: offer.pricing.taxesAndFeesTotal,
      serviceFeeTotal: offer.pricing.serviceFeeTotal,
      grandTotal: offer.pricing.grandTotal,
      baggage: offer.baggage,
      conditions: offer.conditions,
      slices: offer.slices,
      passengers: passengers as PassengerInput[],
    });

    return NextResponse.json({ booking }, { status: 201 });
  } catch (err) {
    console.error("Booking creation error:", err);
    return NextResponse.json(
      { error: "Unable to complete booking. Please try again." },
      { status: 500 }
    );
  }
}
