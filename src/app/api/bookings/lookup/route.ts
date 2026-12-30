import { NextResponse } from "next/server";
import { z } from "zod";
import { lookupBookingByCredentials } from "@/lib/db/repositories";

export const runtime = "nodejs";

const lookupSchema = z
  .object({
    reference: z.string().trim().optional(),
    ticketNumber: z.string().trim().optional(),
    lastName: z.string().trim().min(1, "Passenger surname is required"),
  })
  .refine((d) => Boolean(d.reference || d.ticketNumber), {
    message: "Provide either a booking reference or an e-ticket number.",
  });

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = lookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Provide a booking reference (or ticket number) and passenger surname.",
        },
        { status: 400 }
      );
    }

    const booking = lookupBookingByCredentials(parsed.data);
    if (!booking) {
      return NextResponse.json(
        {
          error:
            "No matching booking was found for that reference/ticket number and passenger surname.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ booking });
  } catch (err) {
    console.error("Booking lookup error:", err);
    return NextResponse.json(
      { error: "Booking lookup failed. Please try again." },
      { status: 500 }
    );
  }
}
