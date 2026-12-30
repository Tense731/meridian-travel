import { NextResponse } from "next/server";
import { getBookingByVerificationToken } from "@/lib/db/repositories";
import { maskPublicPassengerName } from "@/lib/security/crypto";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const booking = getBookingByVerificationToken(token);
  if (!booking) {
    return NextResponse.json(
      {
        valid: false,
        error: "Verification record not found or invalid QR code.",
      },
      { status: 404 }
    );
  }

  const isActive =
    booking.status !== "CANCELLED" && booking.status !== "REFUNDED";

  return NextResponse.json({
    valid: true,
    active: isActive,
    verification: {
      bookingReference: booking.bookingReference,
      ticketNumber: booking.ticketNumber,
      status: booking.status,
      sourceMode: booking.sourceMode,
      issuanceNote: booking.issuanceNote,
      tripType: booking.tripType,
      cabinClass: booking.cabinClass,
      baggage: booking.baggage,
      slices: booking.slices,
      passengersMasked: booking.passengers.map((p) => ({
        displayName: maskPublicPassengerName(p.firstName, p.lastName),
        passengerType: p.passengerType,
        seatNumber: p.seatNumber,
      })),
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    },
  });
}
