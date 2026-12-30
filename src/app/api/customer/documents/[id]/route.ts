import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { decryptSensitive } from "@/lib/security/crypto";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM travel_documents WHERE id = ? AND user_id = ?")
    .get(id, user.id) as
    | {
        id: string;
        label: string;
        document_type: string;
        holder_first_name: string;
        holder_last_name: string;
        document_number_enc: string;
        issuing_country: string;
        nationality: string;
        date_of_birth: string | null;
        gender: string | null;
        expiry_date: string;
      }
    | undefined;

  if (!row) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  return NextResponse.json({
    document: {
      id: row.id,
      label: row.label,
      documentType: row.document_type,
      holderFirstName: row.holder_first_name,
      holderLastName: row.holder_last_name,
      documentNumber: decryptSensitive(row.document_number_enc) ?? "",
      issuingCountry: row.issuing_country,
      nationality: row.nationality,
      dateOfBirth: row.date_of_birth,
      gender: row.gender,
      expiryDate: row.expiry_date,
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const { id } = await context.params;
  const db = getDb();
  const result = db
    .prepare("DELETE FROM travel_documents WHERE id = ? AND user_id = ?")
    .run(id, user.id);

  if (result.changes === 0) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
