import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/security/crypto";

export const runtime = "nodejs";

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(35).optional().nullable(),
  preferredCurrency: z.string().trim().length(3).optional(),
  preferredCabin: z
    .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
    .optional(),
  homeAirport: z.string().trim().max(3).optional().nullable(),
  nationality: z.string().trim().max(80).optional().nullable(),
  dateOfBirth: z.string().trim().max(10).optional().nullable(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid profile values.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const data = parsed.data;
    const now = new Date().toISOString();

    if (data.newPassword) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password." },
          { status: 400 }
        );
      }
      const existing = db
        .prepare("SELECT password_hash FROM users WHERE id = ?")
        .get(user.id) as { password_hash: string } | undefined;
      if (!existing || !verifyPassword(data.currentPassword, existing.password_hash)) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      db.prepare(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?"
      ).run(hashPassword(data.newPassword), now, user.id);
    }

    db.prepare(
      `
      UPDATE users
      SET full_name = COALESCE(?, full_name),
          phone = COALESCE(?, phone),
          preferred_currency = COALESCE(?, preferred_currency),
          preferred_cabin = COALESCE(?, preferred_cabin),
          home_airport = COALESCE(?, home_airport),
          nationality = COALESCE(?, nationality),
          date_of_birth = COALESCE(?, date_of_birth),
          updated_at = ?
      WHERE id = ?
    `
    ).run(
      data.fullName ?? null,
      data.phone ?? null,
      data.preferredCurrency?.toUpperCase() ?? null,
      data.preferredCabin ?? null,
      data.homeAirport?.toUpperCase() || null,
      data.nationality ?? null,
      data.dateOfBirth || null,
      now,
      user.id
    );

    const updated = await getCurrentUser();
    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}
