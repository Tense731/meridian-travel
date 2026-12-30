import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { generateSecureToken } from "@/lib/security/crypto";
import type { CabinClass, UserProfile, UserRole } from "@/types";

export const SESSION_COOKIE_NAME = "meridian_session";
const SESSION_TTL_DAYS = 14;

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  preferred_currency: string;
  preferred_cabin: CabinClass;
  home_airport: string | null;
  nationality: string | null;
  date_of_birth: string | null;
  created_at: string;
}

function mapUserRow(row: UserRow): UserProfile {
  return {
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
  };
}

export async function createSession(userId: string): Promise<string> {
  const db = getDb();
  const token = generateSecureToken(32);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );

  db.prepare(
    "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
  ).run(token, userId, expiresAt.toISOString(), now.toISOString());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT u.id, u.email, u.full_name, u.phone, u.role,
             u.preferred_currency, u.preferred_cabin, u.home_airport,
             u.nationality, u.date_of_birth, u.created_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token = ?
    `
    )
    .get(token) as (UserRow & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
    return null;
  }

  return mapUserRow(row);
}

export async function requireUser(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<UserProfile> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  if (user.role !== "ADMIN") {
    throw new Error("FORBIDDEN");
  }
  return user;
}
