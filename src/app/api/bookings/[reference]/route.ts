import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getBookingByReference } from "@/lib/db/repositories";

export const runtime = "nodejs";

function isAuthorizedForBooking(
  booking: NonNullable<ReturnType<typeof getBookingByReference>>,
  user: Awaited<ReturnType<typeof getCurrentUser>>,
  surname?: string | null,
  token?: string | null
): boolean {
  if (user?.role === "ADMIN") return true;
  if (user && booking.userId && booking.userId === user.id) return true;
  if (token && token.trim() === booking.verificationToken) return true;
  if (
    surname &&
    booking.passengers.some(
      (p) => p.lastName.trim().toLowerCase() === surname.trim().toLowerCase()
    )
  ) {
    return true;
  }
  return false;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  const booking = getBookingByReference(reference);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const surname = searchParams.get("surname");
  const token = searchParams.get("token");
  const user = await getCurrentUser();

  if (!isAuthorizedForBooking(booking, user, surname, token)) {
    return NextResponse.json(
      {
        error:
          "Please sign in or verify your passenger surname to view full booking details.",
      },
      { status: 403 }
    );
  }

  return NextResponse.json({ booking });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ reference: string }> }
) {
  const { reference } = await context.params;
  const booking = getBookingByReference(reference);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    surname?: string;
    token?: string;
  };
  const user = await getCurrentUser();

  if (!isAuthorizedForBooking(booking, user, body.surname, body.token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  if (body.action === "cancel") {
    if (booking.status === "CANCELLED" || booking.status === "REFUNDED") {
      return NextResponse.json(
        { error: "This booking is already cancelled." },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = new Date().toISOString();
    db.prepare(
      "UPDATE bookings SET status = 'CANCELLED', updated_at = ? WHERE id = ?"
    ).run(now, booking.id);

    const updated = getBookingByReference(reference);
    return NextResponse.json({ booking: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
