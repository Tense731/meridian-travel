import { CURRENCIES } from "@/data/aviation";

export function formatCurrency(
  amountUsd: number,
  currencyCode = "USD"
): string {
  const code = currencyCode.toUpperCase();
  const cfg = CURRENCIES[code] ?? CURRENCIES.USD;
  const converted = amountUsd * cfg.rateFromUsd;
  const fractionDigits = code === "JPY" || code === "NGN" ? 0 : 2;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(converted);
  } catch {
    return `${cfg.symbol}${converted.toFixed(fractionDigits)}`;
  }
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function formatTimeShort(isoOrTime: string): string {
  if (!isoOrTime) return "--:--";
  if (/^\d{2}:\d{2}$/.test(isoOrTime)) return isoOrTime;
  const match = isoOrTime.match(/T(\d{2}:\d{2})/);
  if (match) return match[1];
  const d = new Date(isoOrTime);
  if (Number.isNaN(d.getTime())) return isoOrTime;
  return d.toISOString().slice(11, 16);
}

export function formatDateReadable(isoOrDate: string): string {
  if (!isoOrDate) return "—";
  const datePart = isoOrDate.includes("T") ? isoOrDate.split("T")[0] : isoOrDate;
  const [y, m, day] = datePart.split("-").map(Number);
  if (!y || !m || !day) return isoOrDate;
  const dt = new Date(Date.UTC(y, m - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatDateShort(isoOrDate: string): string {
  if (!isoOrDate) return "—";
  const datePart = isoOrDate.includes("T") ? isoOrDate.split("T")[0] : isoOrDate;
  const [y, m, day] = datePart.split("-").map(Number);
  if (!y || !m || !day) return isoOrDate;
  const dt = new Date(Date.UTC(y, m - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDayOffset(departureIso: string, arrivalIso: string): number {
  const d1 = departureIso.slice(0, 10);
  const d2 = arrivalIso.slice(0, 10);
  if (!d1 || !d2 || d1 === d2) return 0;
  const t1 = Date.parse(`${d1}T00:00:00Z`);
  const t2 = Date.parse(`${d2}T00:00:00Z`);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return 0;
  return Math.round((t2 - t1) / 86_400_000);
}

export function formatCabinLabel(cabin: string): string {
  switch (cabin) {
    case "ECONOMY":
      return "Economy";
    case "PREMIUM_ECONOMY":
      return "Premium Economy";
    case "BUSINESS":
      return "Business Class";
    case "FIRST":
      return "First Class";
    default:
      return cabin;
  }
}

export function formatSexLabel(sex?: string | null): string {
  switch ((sex || "").toUpperCase()) {
    case "MALE":
      return "Male";
    case "FEMALE":
      return "Female";
    case "NON_BINARY":
      return "Non-Binary (X)";
    case "UNDISCLOSED":
      return "Undisclosed";
    default:
      return "—";
  }
}

export function formatSeatPreferenceLabel(pref?: string | null): string {
  switch ((pref || "").toUpperCase()) {
    case "WINDOW":
      return "Window";
    case "AISLE":
      return "Aisle";
    case "EXTRA_LEGROOM":
      return "Extra Legroom";
    default:
      return "Standard";
  }
}

/** Great-circle haversine distance in kilometers */
export function greatCircleDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** Spherical linear interpolation along a great-circle route */
export function interpolateGreatCircle(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  fraction: number
): { lat: number; lon: number } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const lam1 = toRad(lon1);
  const phi2 = toRad(lat2);
  const lam2 = toRad(lon2);

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((phi2 - phi1) / 2) ** 2 +
          Math.cos(phi1) * Math.cos(phi2) * Math.sin((lam2 - lam1) / 2) ** 2
      )
    );

  if (d < 1e-6) return { lat: lat1, lon: lon1 };
  const A = Math.sin((1 - fraction) * d) / Math.sin(d);
  const B = Math.sin(fraction * d) / Math.sin(d);
  const x = A * Math.cos(phi1) * Math.cos(lam1) + B * Math.cos(phi2) * Math.cos(lam2);
  const y = A * Math.cos(phi1) * Math.sin(lam1) + B * Math.cos(phi2) * Math.sin(lam2);
  const z = A * Math.sin(phi1) + B * Math.sin(phi2);
  return {
    lat: toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))),
    lon: toDeg(Math.atan2(y, x)),
  };
}

/** Initial bearing (0-359 degrees true north) from point 1 to point 2 */
export function greatCircleBearingDegrees(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLam = toRad(lon2 - lon1);
  const y = Math.sin(dLam) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLam);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

/** Formats latitude/longitude cleanly e.g. 47.82°N, 36.14°W */
export function formatCoordinates(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lon).toFixed(2)}°${ew}`;
}

/** Adds minutes to an ISO-like local timestamp YYYY-MM-DDTHH:mm:ss */
export function addMinutesToIso(iso: string, minutesToAdd: number): string {
  if (!iso) return iso;
  const normalized = iso.endsWith("Z") ? iso : `${iso}Z`;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return iso;
  const next = new Date(ms + minutesToAdd * 60_000);
  return next.toISOString().slice(0, 19);
}
