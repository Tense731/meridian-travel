import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT u.id, u.email, u.full_name, u.phone, u.role, u.preferred_currency,
             u.preferred_cabin, u.home_airport, u.nationality, u.created_at,
             COUNT(b.id) as booking_count,
             COALESCE(SUM(CASE WHEN b.status NOT IN ('CANCELLED', 'REFUNDED') THEN b.grand_total ELSE 0 END), 0) as total_spend
      FROM users u
      LEFT JOIN bookings b ON b.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `
    )
    .all() as unknown as Array<{
    id: string;
    email: string;
    full_name: string;
    phone: string | null;
    role: string;
    preferred_currency: string;
    preferred_cabin: string;
    home_airport: string | null;
    nationality: string | null;
    created_at: string;
    booking_count: number;
    total_spend: number;
  }>;

  return NextResponse.json({
    customers: rows.map((r) => ({
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      phone: r.phone,
      role: r.role,
      preferredCurrency: r.preferred_currency,
      preferredCabin: r.preferred_cabin,
      homeAirport: r.home_airport,
      nationality: r.nationality,
      createdAt: r.created_at,
      bookingCount: r.booking_count,
      totalSpendUsd: Math.round(r.total_spend),
    })),
  });
}
