import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { listTravelDocumentsForUser } from "@/lib/db/repositories";
import { encryptSensitive, generateId } from "@/lib/security/crypto";

export const runtime = "nodejs";

const docSchema = z.object({
  label: z.string().trim().min(2, "Label is required").max(80),
  documentType: z
    .enum(["PASSPORT", "NATIONAL_ID", "VISA", "KNOWN_TRAVELER"])
    .default("PASSPORT"),
  holderFirstName: z.string().trim().min(1, "First name required").max(80),
  holderLastName: z.string().trim().min(1, "Last name required").max(80),
  documentNumber: z.string().trim().min(4, "Document number required").max(32),
  issuingCountry: z.string().trim().min(2).max(80),
  nationality: z.string().trim().min(2).max(80),
  dateOfBirth: z.string().trim().max(10).optional().nullable(),
  gender: z.string().trim().max(20).optional().nullable(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid expiry date required"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const documents = listTravelDocumentsForUser(user.id);
  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = docSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your travel document fields.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = getDb();
    const id = generateId("doc");
    const now = new Date().toISOString();

    db.prepare(
      `
      INSERT INTO travel_documents (
        id, user_id, label, document_type, holder_first_name, holder_last_name,
        document_number_enc, document_number_last4, issuing_country, nationality,
        date_of_birth, gender, expiry_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      user.id,
      d.label,
      d.documentType,
      d.holderFirstName,
      d.holderLastName,
      encryptSensitive(d.documentNumber)!,
      d.documentNumber.slice(-4),
      d.issuingCountry,
      d.nationality,
      d.dateOfBirth || null,
      d.gender || null,
      d.expiryDate,
      now
    );

    const documents = listTravelDocumentsForUser(user.id);
    return NextResponse.json({ documents }, { status: 201 });
  } catch (err) {
    console.error("Create travel document error:", err);
    return NextResponse.json(
      { error: "Unable to save travel document." },
      { status: 500 }
    );
  }
}
