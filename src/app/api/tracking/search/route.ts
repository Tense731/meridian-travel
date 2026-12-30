import { NextResponse } from "next/server";
import {
  findBookingsLinkedToFlight,
  getBookingByReference,
  listTrackingRecords,
  searchOrProvisionTrackingRecords,
} from "@/lib/db/repositories";
import { getCurrentUser } from "@/lib/auth/session";
import type { BookingRecord, FlightTrackingRecord } from "@/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const flightNumber = searchParams.get("flightNumber")?.trim() || undefined;
    const flightDate = searchParams.get("flightDate")?.trim() || undefined;
    const origin = searchParams.get("origin")?.trim() || undefined;
    const destination = searchParams.get("destination")?.trim() || undefined;
    const bookingRef = searchParams.get("bookingRef")?.trim() || undefined;

    const currentUser = await getCurrentUser();
    let linkedBookings: BookingRecord[] = [];
    let records: FlightTrackingRecord[] = [];

    if (bookingRef) {
      const booking = getBookingByReference(bookingRef);
      if (booking) {
        linkedBookings = [booking];
        const allSegments = booking.slices.flatMap((s) => s.segments);
        const seenIds = new Set<string>();
        for (const seg of allSegments) {
          const found = searchOrProvisionTrackingRecords({
            flightNumber: seg.flightNumber,
            flightDate: seg.departureAt.slice(0, 10),
          });
          for (const rec of found) {
            if (!seenIds.has(rec.id)) {
              seenIds.add(rec.id);
              records.push(rec);
            }
          }
        }
      }
    } else if (!flightNumber && !origin && !destination) {
      records = listTrackingRecords().slice(0, 12);
    } else {
      records = searchOrProvisionTrackingRecords({
        flightNumber,
        flightDate,
        origin,
        destination,
      });
    }

    // Link signed-in customer's (or admin's) bookings to the primary displayed flight
    if (linkedBookings.length === 0 && records.length > 0 && currentUser) {
      const primary = records[0];
      linkedBookings = findBookingsLinkedToFlight(
        primary.flightNumber,
        primary.flightDate,
        currentUser.id,
        currentUser.role === "ADMIN"
      );
    }

    return NextResponse.json({
      records,
      sourceMode: "SIMULATION",
      notice:
        "Meridian Simulated Flight Tracking — aircraft location, altitude, speed, ETA, and status transitions are generated and persisted by Meridian's backend simulation engine (not real-world ADS-B telemetry).",
      linkedBookings: linkedBookings.map((b) => ({
        bookingReference: b.bookingReference,
        ticketNumber: b.ticketNumber,
        status: b.status,
        sourceMode: b.sourceMode,
        cabinClass: b.cabinClass,
        passengers: b.passengers.map((p) => ({
          firstName: p.firstName,
          lastName: p.lastName,
          seatNumber: p.seatNumber,
          passengerType: p.passengerType,
        })),
        verificationToken: b.verificationToken,
      })),
    });
  } catch (err) {
    console.error("Flight tracking error:", err);
    return NextResponse.json(
      { error: "Unable to load flight tracking records." },
      { status: 500 }
    );
  }
}
