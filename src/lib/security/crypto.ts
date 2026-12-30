import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function getEncryptionKey(): Buffer {
  const configured = process.env.MERIDIAN_ENCRYPTION_KEY?.trim();
  if (configured) {
    if (/^[0-9a-fA-F]{64}$/.test(configured)) {
      return Buffer.from(configured, "hex");
    }
    return crypto.createHash("sha256").update(configured).digest();
  }
  // Deterministic local fallback for preview/dev environments only.
  return crypto
    .createHash("sha256")
    .update("meridian-travel-local-preview-encryption-key-v1")
    .digest();
}

export function isCustomEncryptionKeyConfigured(): boolean {
  return Boolean(process.env.MERIDIAN_ENCRYPTION_KEY?.trim());
}

export function encryptSensitive(plaintext: string | null | undefined): string | null {
  if (!plaintext || !plaintext.trim()) return null;
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext.trim(), "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSensitive(ciphertext: string | null | undefined): string | null {
  if (!ciphertext) return null;
  try {
    const parts = ciphertext.split(":");
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, dataHex] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskDocumentNumber(value: string | null | undefined): string | null {
  if (!value || !value.trim()) return null;
  const clean = value.trim();
  if (clean.length <= 4) return "•".repeat(clean.length);
  return `${"•".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function maskFromLast4(last4: string | null | undefined): string | null {
  if (!last4) return null;
  return `•••••${last4}`;
}

export function maskPublicPassengerName(firstName: string, lastName: string): string {
  const initial = firstName.trim().charAt(0).toUpperCase();
  return `${initial}. ${lastName.trim()}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateSecureToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function generateMeridianBookingRef(): string {
  const bytes = crypto.randomBytes(6);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `MRD-${code}`;
}

/** Generates a clearly identified Meridian simulated ticket number */
export function generateSimulatedTicketNumber(): string {
  const bytes = crypto.randomBytes(5);
  let digits = "";
  for (let i = 0; i < 10; i++) {
    const b = bytes[Math.floor(i / 2)];
    const nib = i % 2 === 0 ? b >> 4 : b & 0x0f;
    digits += String(nib % 10);
  }
  return `MRD-TKT-${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}
