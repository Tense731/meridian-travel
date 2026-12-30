import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getBookingByReference } from "@/lib/db/repositories";
import { generateElectronicTicketPdf } from "@/lib/pdf/ticket-generator";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await context.params;
    const booking = getBookingByReference(reference);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const surname = searchParams.get("surname");
    const token = searchParams.get("token");
    const user = await getCurrentUser();

    const allowed =
      user?.role === "ADMIN" ||
      (user && booking.userId === user.id) ||
      (token && token.trim() === booking.verificationToken) ||
      (surname &&
        booking.passengers.some(
          (p) => p.lastName.trim().toLowerCase() === surname.trim().toLowerCase()
        ));

    if (!allowed) {
      return NextResponse.json(
        { error: "Authorization required to download this ticket." },
        { status: 403 }
      );
    }

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.trim() ||
      process.env.RENDER_EXTERNAL_URL?.trim() ||
      new URL(request.url).origin ||
      "http://localhost:3000";

    const pdfBytes = await generateElectronicTicketPdf(booking, origin);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Meridian-Itinerary-${booking.bookingReference}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("Ticket PDF generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate PDF itinerary." },
      { status: 500 }
    );
  }
}
