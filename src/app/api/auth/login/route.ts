import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/security/crypto";

export const runtime = "nodejs";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid email and password." },
        { status: 400 }
      );
    }

    const db = getDb();
    const row = db
      .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)")
      .get(parsed.data.email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          phone: string | null;
          role: "CUSTOMER" | "ADMIN";
          preferred_currency: string;
          preferred_cabin: string;
          home_airport: string | null;
          nationality: string | null;
          date_of_birth: string | null;
          created_at: string;
        }
      | undefined;

    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await createSession(row.id);

    return NextResponse.json({
      user: {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: row.role,
        preferredCurrency: row.preferred_currency,
        preferredCabin: row.preferred_cabin,
        homeAirport: row.home_airport,
        nationality: row.nationality,
        dateOfBirth: row.date_of_birth,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
