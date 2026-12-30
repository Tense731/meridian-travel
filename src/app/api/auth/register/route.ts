import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { generateId, hashPassword } from "@/lib/security/crypto";

export const runtime = "nodejs";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  phone: z.string().trim().max(32).optional(),
  nationality: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please review your registration details.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    const existing = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)")
      .get(email);
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const id = generateId("usr");
    const now = new Date().toISOString();
    db.prepare(
      `
      INSERT INTO users (
        id, email, password_hash, full_name, phone, role,
        preferred_currency, preferred_cabin, nationality, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'USD', 'ECONOMY', ?, ?, ?)
    `
    ).run(
      id,
      email,
      hashPassword(parsed.data.password),
      parsed.data.fullName,
      parsed.data.phone || null,
      parsed.data.nationality || null,
      now,
      now
    );

    await createSession(id);

    return NextResponse.json(
      {
        user: {
          id,
          email,
          fullName: parsed.data.fullName,
          phone: parsed.data.phone || null,
          role: "CUSTOMER",
          preferredCurrency: "USD",
          preferredCabin: "ECONOMY",
          homeAirport: null,
          nationality: parsed.data.nationality || null,
          dateOfBirth: null,
          createdAt: now,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Registration failed. Please try again." },
      { status: 500 }
    );
  }
}
