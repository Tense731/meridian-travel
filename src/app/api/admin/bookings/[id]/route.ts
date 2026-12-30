import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { getBookingById } from "@/lib/db/repositories";

export const runtime = "nodejs";

const patchBookingSchema = z.object({
  status: z
    .enum(["PENDING", "CONFIRMED", "TICKETED", "CANCELLED", "REFUNDED"])
    .optional(),
  cabinClass: z
    .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
    .optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().min(5).max(35).optional(),
  issuanceNote: z.string().trim().max(300).optional(),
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
  const existing = getBookingById(id);
  if (!existing) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = patchBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid update payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    const now = new Date().toISOString();

    db.prepare(
      `
      UPDATE bookings
      SET status = COALESCE(?, status),
          cabin_class = COALESCE(?, cabin_class),
          contact_email = COALESCE(?, contact_email),
          contact_phone = COALESCE(?, contact_phone),
          issuance_note = COALESCE(?, issuance_note),
          updated_at = ?
      WHERE id = ?
    `
    ).run(
      d.status ?? null,
      d.cabinClass ?? null,
      d.contactEmail ?? null,
      d.contactPhone ?? null,
      d.issuanceNote ?? null,
      now,
      id
    );

    const updated = getBookingById(id);
    return NextResponse.json({ booking: updated });
  } catch (err) {
    console.error("Admin patch booking error:", err);
    return NextResponse.json(
      { error: "Failed to update booking." },
      { status: 500 }
    );
  }
}
