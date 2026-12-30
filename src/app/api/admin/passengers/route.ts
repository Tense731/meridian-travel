import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { maskFromLast4 } from "@/lib/security/crypto";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT p.*, b.booking_reference, b.status as booking_status, b.cabin_class, b.created_at as booking_created_at
      FROM passengers p
      JOIN bookings b ON b.id = p.booking_id
      ORDER BY b.created_at DESC
    `
    )
    .all() as unknown as Array<{
    id: string;
    booking_id: string;
    booking_reference: string;
    booking_status: string;
    cabin_class: string;
    booking_created_at: string;
    passenger_type: string;
    first_name: string;
    last_name: string;
    date_of_birth: string;
    gender: string;
    nationality: string;
    passport_last4: string | null;
    passport_issuing_country: string | null;
    passport_expiry: string | null;
    email: string | null;
    phone: string | null;
    seat_preference: string | null;
    seat_number: string | null;
    special_assistance_json: string;
    special_assistance_notes: string | null;
  }>;

  let passengers = rows.map((r) => ({
    id: r.id,
    bookingId: r.booking_id,
    bookingReference: r.booking_reference,
    bookingStatus: r.booking_status,
    cabinClass: r.cabin_class,
    bookingCreatedAt: r.booking_created_at,
    passengerType: r.passenger_type,
    firstName: r.first_name,
    lastName: r.last_name,
    dateOfBirth: r.date_of_birth,
    gender: r.gender,
    nationality: r.nationality,
    passportNumberMasked: maskFromLast4(r.passport_last4),
    passportIssuingCountry: r.passport_issuing_country,
    passportExpiry: r.passport_expiry,
    email: r.email,
    phone: r.phone,
    seatPreference: r.seat_preference,
    seatNumber: r.seat_number,
    specialAssistance: JSON.parse(r.special_assistance_json || "[]") as string[],
    specialAssistanceNotes: r.special_assistance_notes,
  }));

  if (q) {
    passengers = passengers.filter(
      (p) =>
        `${p.firstName} ${p.lastName}`.toLowerCase().includes(q) ||
        p.bookingReference.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        (p.email && p.email.toLowerCase().includes(q))
    );
  }

  return NextResponse.json({ passengers });
}
