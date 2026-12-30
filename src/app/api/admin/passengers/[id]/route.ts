import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export const runtime = "nodejs";

const patchPaxSchema = z.object({
  seatNumber: z.string().trim().max(10).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(35).optional().nullable(),
  specialAssistance: z.array(z.string()).optional(),
  specialAssistanceNotes: z.string().trim().max(300).optional().nullable(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await context.params;
  const body = await request.json();
  const parsed = patchPaxSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid passenger update" }, { status: 400 });
  }

  const d = parsed.data;
  const db = getDb();
  const res = db
    .prepare(
      `
      UPDATE passengers
      SET seat_number = COALESCE(?, seat_number),
          email = COALESCE(?, email),
          phone = COALESCE(?, phone),
          special_assistance_json = COALESCE(?, special_assistance_json),
          special_assistance_notes = COALESCE(?, special_assistance_notes)
      WHERE id = ?
    `
    )
    .run(
      d.seatNumber !== undefined ? d.seatNumber : null,
      d.email !== undefined ? d.email || null : null,
      d.phone !== undefined ? d.phone : null,
      d.specialAssistance !== undefined ? JSON.stringify(d.specialAssistance) : null,
      d.specialAssistanceNotes !== undefined ? d.specialAssistanceNotes : null,
      id
    );

  if (res.changes === 0) {
    return NextResponse.json({ error: "Passenger not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
