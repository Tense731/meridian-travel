import { getDb } from "@/lib/db";
import { addDaysToIsoDate, getTodayIsoDate } from "@/lib/format";
import {
  encryptSensitive,
  generateId,
  generateMeridianBookingRef,
  generateSecureToken,
  generateSimulatedTicketNumber,
  maskFromLast4,
} from "@/lib/security/crypto";
import {
  computeSimulatedTelemetry,
  hydrateTrackingRecord,
  type RawTrackingRow,
} from "@/lib/simulation/tracking-engine";
import type {
  BaggageAllowance,
  BookingRecord,
  BookingStatus,
  CabinClass,
  CatalogFlightSchedule,
  FareConditions,
  FlightItinerarySlice,
  FlightTrackingRecord,
  PassengerInput,
  StoredPassenger,
  TravelDocument,
  TripType,
} from "@/types";

interface BookingRow {
  id: string;
  booking_reference: string;
  ticket_number: string | null;
  verification_token: string;
  user_id: string | null;
  status: BookingStatus;
  source_mode: string;
  issuance_note: string;
  trip_type: TripType;
  cabin_class: CabinClass;
  contact_email: string;
  contact_phone: string;
  payment_method: string;
  currency: string;
  base_fare_total: number;
  taxes_and_fees_total: number;
  service_fee_total: number;
  grand_total: number;
  baggage_json: string;
  conditions_json: string;
  slices_json: string;
  created_at: string;
  updated_at: string;
}

interface PassengerRow {
  id: string;
  booking_id: string;
  passenger_type: "ADULT" | "CHILD" | "INFANT";
  first_name: string;
  last_name: string;
  date_of_birth: string;
  gender: string;
  nationality: string;
  passport_last4: string | null;
  passport_issuing_country: string | null;
  passport_expiry: string | null;
  email: string | null;
  phone: string | null;
  seat_preference: string | null;
  seat_number: string | null;
  special_assistance_json: string;
  special_assistance_notes: string | null;
}

interface ScheduleRow {
  id: string;
  airline_code: string;
  flight_number: string;
  origin: string;
  destination: string;
  departure_time: string;
  arrival_time: string;
  arrival_day_offset: number;
  duration_minutes: number;
  aircraft: string;
  origin_terminal: string;
  destination_terminal: string;
  economy_price_usd: number;
  premium_economy_price_usd: number;
  business_price_usd: number;
  first_price_usd: number;
  seats_available: number;
  baggage_checked_pieces: number;
  baggage_checked_kg: number;
  refundable: number;
  active: number;
}

function mapPassengerRow(p: PassengerRow): StoredPassenger {
  let special: string[] = [];
  try {
    special = JSON.parse(p.special_assistance_json || "[]");
  } catch {
    special = [];
  }
  return {
    id: p.id,
    bookingId: p.booking_id,
    passengerType: p.passenger_type,
    firstName: p.first_name,
    lastName: p.last_name,
    dateOfBirth: p.date_of_birth,
    gender: p.gender,
    nationality: p.nationality,
    passportNumberMasked: maskFromLast4(p.passport_last4),
    passportIssuingCountry: p.passport_issuing_country,
    passportExpiry: p.passport_expiry,
    email: p.email,
    phone: p.phone,
    seatPreference: p.seat_preference,
    seatNumber: p.seat_number,
    specialAssistance: special,
    specialAssistanceNotes: p.special_assistance_notes,
  };
}

function mapBookingRow(row: BookingRow, passengers: StoredPassenger[]): BookingRecord {
  return {
    id: row.id,
    bookingReference: row.booking_reference,
    ticketNumber: row.ticket_number || "MRD-TKT-000-0000000",
    verificationToken: row.verification_token,
    userId: row.user_id,
    status: row.status,
    sourceMode: "SIMULATION",
    issuanceNote: row.issuance_note,
    tripType: row.trip_type,
    cabinClass: row.cabin_class,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    bookingMethod: row.payment_method,
    currency: row.currency,
    baseFareTotal: row.base_fare_total,
    taxesAndFeesTotal: row.taxes_and_fees_total,
    serviceFeeTotal: row.service_fee_total,
    grandTotal: row.grand_total,
    baggage: JSON.parse(row.baggage_json) as BaggageAllowance,
    conditions: JSON.parse(row.conditions_json) as FareConditions,
    slices: JSON.parse(row.slices_json) as FlightItinerarySlice[],
    passengers,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapScheduleRow(row: ScheduleRow): CatalogFlightSchedule {
  return {
    id: row.id,
    airlineCode: row.airline_code,
    flightNumber: row.flight_number,
    origin: row.origin,
    destination: row.destination,
    departureTime: row.departure_time,
    arrivalTime: row.arrival_time,
    arrivalDayOffset: row.arrival_day_offset,
    durationMinutes: row.duration_minutes,
    aircraft: row.aircraft,
    originTerminal: row.origin_terminal,
    destinationTerminal: row.destination_terminal,
    economyPriceUsd: row.economy_price_usd,
    premiumEconomyPriceUsd: row.premium_economy_price_usd,
    businessPriceUsd: row.business_price_usd,
    firstPriceUsd: row.first_price_usd,
    seatsAvailable: row.seats_available,
    baggageCheckedPieces: row.baggage_checked_pieces,
    baggageCheckedKg: row.baggage_checked_kg,
    refundable: row.refundable === 1,
    active: row.active === 1,
  };
}

function hydrateBookings(rows: BookingRow[]): BookingRecord[] {
  if (rows.length === 0) return [];
  const db = getDb();
  const stmt = db.prepare("SELECT * FROM passengers WHERE booking_id = ?");
  return rows.map((row) => {
    const paxRows = stmt.all(row.id) as unknown as PassengerRow[];
    return mapBookingRow(row, paxRows.map(mapPassengerRow));
  });
}

export function getBookingByReference(reference: string): BookingRecord | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM bookings WHERE UPPER(booking_reference) = UPPER(?) OR UPPER(ticket_number) = UPPER(?)"
    )
    .get(reference.trim(), reference.trim()) as unknown as BookingRow | undefined;
  if (!row) return null;
  return hydrateBookings([row])[0] ?? null;
}

export function getBookingById(id: string): BookingRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM bookings WHERE id = ?")
    .get(id) as unknown as BookingRow | undefined;
  if (!row) return null;
  return hydrateBookings([row])[0] ?? null;
}

export function getBookingByVerificationToken(token: string): BookingRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM bookings WHERE verification_token = ?")
    .get(token.trim()) as unknown as BookingRow | undefined;
  if (!row) return null;
  return hydrateBookings([row])[0] ?? null;
}

export function lookupBookingByCredentials(params: {
  reference?: string;
  ticketNumber?: string;
  lastName: string;
}): BookingRecord | null {
  const db = getDb();
  const lastName = params.lastName.trim().toLowerCase();
  if (!lastName) return null;

  let row: BookingRow | undefined;
  if (params.reference?.trim()) {
    row = db
      .prepare(
        "SELECT * FROM bookings WHERE UPPER(booking_reference) = UPPER(?) OR UPPER(ticket_number) = UPPER(?)"
      )
      .get(params.reference.trim(), params.reference.trim()) as unknown as
      | BookingRow
      | undefined;
  } else if (params.ticketNumber?.trim()) {
    row = db
      .prepare("SELECT * FROM bookings WHERE UPPER(ticket_number) = UPPER(?)")
      .get(params.ticketNumber.trim()) as unknown as BookingRow | undefined;
  }

  if (!row) return null;
  const hydrated = hydrateBookings([row])[0];
  if (!hydrated) return null;

  const hasMatchingSurname = hydrated.passengers.some(
    (p) => p.lastName.trim().toLowerCase() === lastName
  );
  if (!hasMatchingSurname) return null;

  return hydrated;
}

export function listBookingsForUser(userId: string): BookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as unknown as BookingRow[];
  return hydrateBookings(rows);
}

export function listAllBookings(filters?: {
  query?: string;
  status?: string;
}): BookingRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM bookings ORDER BY created_at DESC")
    .all() as unknown as BookingRow[];
  let hydrated = hydrateBookings(rows);

  if (filters?.status && filters.status !== "ALL") {
    hydrated = hydrated.filter((b) => b.status === filters.status);
  }
  if (filters?.query?.trim()) {
    const q = filters.query.trim().toLowerCase();
    hydrated = hydrated.filter(
      (b) =>
        b.bookingReference.toLowerCase().includes(q) ||
        b.ticketNumber.toLowerCase().includes(q) ||
        b.contactEmail.toLowerCase().includes(q) ||
        b.passengers.some((p) =>
          `${p.firstName} ${p.lastName}`.toLowerCase().includes(q)
        ) ||
        b.slices.some(
          (s) =>
            s.origin.toLowerCase().includes(q) ||
            s.destination.toLowerCase().includes(q) ||
            s.segments.some((seg) => seg.flightNumber.toLowerCase().includes(q))
        )
    );
  }
  return hydrated;
}

export function generateUniqueBookingReference(): string {
  const db = getDb();
  const check = db.prepare("SELECT 1 FROM bookings WHERE booking_reference = ?");
  for (let i = 0; i < 20; i++) {
    const candidate = generateMeridianBookingRef();
    if (!check.get(candidate)) return candidate;
  }
  return `MRD-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export function generateUniqueTicketNumber(): string {
  const db = getDb();
  const check = db.prepare("SELECT 1 FROM bookings WHERE ticket_number = ?");
  for (let i = 0; i < 20; i++) {
    const candidate = generateSimulatedTicketNumber();
    if (!check.get(candidate)) return candidate;
  }
  return `MRD-TKT-${Date.now().toString().slice(-10)}`;
}

export interface CreateBookingInput {
  userId: string | null;
  status: BookingStatus;
  issuanceNote?: string;
  tripType: TripType;
  cabinClass: CabinClass;
  contactEmail: string;
  contactPhone: string;
  bookingMethod?: string;
  currency: string;
  baseFareTotal: number;
  taxesAndFeesTotal: number;
  serviceFeeTotal: number;
  grandTotal: number;
  baggage: BaggageAllowance;
  conditions: FareConditions;
  slices: FlightItinerarySlice[];
  passengers: PassengerInput[];
}

export function createBookingRecord(input: CreateBookingInput): BookingRecord {
  const db = getDb();
  const id = generateId("bkg");
  const bookingReference = generateUniqueBookingReference();
  const ticketNumber = generateUniqueTicketNumber();
  const verificationToken = generateSecureToken(20);
  const now = new Date().toISOString();

  const issuanceNote =
    input.issuanceNote ||
    "Issued by Meridian Travel. Digital booking reference and electronic flight itinerary.";
  const bookingMethod =
    input.bookingMethod || "Instant Digital Confirmation";

  db.exec("BEGIN");
  try {
    db.prepare(
      `
      INSERT INTO bookings (
        id, booking_reference, ticket_number, verification_token, user_id, status, source_mode,
        airline_pnr, e_ticket_number, issuance_note, trip_type, cabin_class,
        contact_email, contact_phone, payment_method, payment_status, payment_last4,
        currency, base_fare_total, taxes_and_fees_total, service_fee_total, grand_total,
        baggage_json, conditions_json, slices_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'SIMULATION', NULL, NULL, ?, ?, ?, ?, ?, ?, 'SIMULATED_NO_PAYMENT', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    ).run(
      id,
      bookingReference,
      ticketNumber,
      verificationToken,
      input.userId,
      input.status,
      issuanceNote,
      input.tripType,
      input.cabinClass,
      input.contactEmail.trim(),
      input.contactPhone.trim(),
      bookingMethod,
      input.currency.toUpperCase(),
      input.baseFareTotal,
      input.taxesAndFeesTotal,
      input.serviceFeeTotal,
      input.grandTotal,
      JSON.stringify(input.baggage),
      JSON.stringify(input.conditions),
      JSON.stringify(input.slices),
      now,
      now
    );

    const insertPax = db.prepare(
      `
      INSERT INTO passengers (
        id, booking_id, passenger_type, first_name, last_name, date_of_birth,
        gender, nationality, passport_number_enc, passport_last4,
        passport_issuing_country, passport_expiry, email, phone,
        seat_preference, seat_number, special_assistance_json, special_assistance_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    );

    const defaultRow =
      input.cabinClass === "FIRST"
        ? 2
        : input.cabinClass === "BUSINESS"
          ? 6
          : 21;
    const seatLetters = ["A", "C", "D", "F", "K"];

    input.passengers.forEach((p, idx) => {
      const passportClean = p.passportNumber?.trim() || null;
      const passportEnc = passportClean ? encryptSensitive(passportClean) : null;
      const passportLast4 = passportClean ? passportClean.slice(-4) : null;
      const assignedSeat =
        p.seatNumber?.trim() ||
        `${defaultRow + Math.floor(idx / 2)}${
          p.seatPreference === "WINDOW"
            ? idx % 2 === 0
              ? "A"
              : "K"
            : p.seatPreference === "AISLE"
              ? idx % 2 === 0
                ? "C"
                : "D"
              : seatLetters[idx % seatLetters.length]
        }`;

      insertPax.run(
        generateId("pax"),
        id,
        p.passengerType,
        p.firstName.trim(),
        p.lastName.trim(),
        p.dateOfBirth,
        p.gender,
        p.nationality.trim(),
        passportEnc,
        passportLast4,
        p.passportIssuingCountry?.trim() || null,
        p.passportExpiry || null,
        p.email?.trim() || null,
        p.phone?.trim() || null,
        p.seatPreference || null,
        assignedSeat,
        JSON.stringify(p.specialAssistance ?? []),
        p.specialAssistanceNotes?.trim() || null
      );
    });

    // Guarantee every booked segment has its own persistent live-simulated tracking record!
    const findTracking = db.prepare(
      "SELECT id FROM flight_tracking_records WHERE UPPER(flight_number) = UPPER(?) AND flight_date = ?"
    );
    const insertTracking = db.prepare(
      `
      INSERT INTO flight_tracking_records (
        id, airline_code, flight_number, flight_date, origin, destination, aircraft,
        status, source_mode, duration_minutes, scheduled_departure, actual_departure,
        scheduled_arrival, estimated_arrival, actual_arrival, delay_minutes, delay_reason,
        departure_terminal, departure_gate, arrival_terminal, arrival_gate, baggage_claim,
        progress_percent, progress_exact, sim_auto_advance, sim_speed_multiplier,
        sim_last_tick_at, sim_phase_elapsed_sec, current_lat, current_lon,
        altitude_feet, ground_speed_knots, heading_degrees, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SIMULATION', ?, ?, ?, ?, ?, NULL, 0, NULL, ?, ?, ?, ?, ?, ?, ?, 1, 60, ?, 0, ?, ?, ?, ?, ?, ?)
    `
    );
    const insertLink = db.prepare(
      "INSERT INTO booking_flights (id, booking_id, flight_number, flight_date, tracking_record_id) VALUES (?, ?, ?, ?, ?)"
    );

    const gates = ["A12", "B18", "C24", "D8", "G14", "E5"];
    let segCounter = 0;

    for (const slice of input.slices) {
      for (const seg of slice.segments) {
        const flightDate = seg.departureAt.slice(0, 10);
        const normalizedFlightNum = seg.flightNumber
          .replace(/\s+/g, "")
          .toUpperCase();
        const existing = findTracking.get(normalizedFlightNum, flightDate) as
          | { id: string }
          | undefined;
        let trackingId = existing?.id;

        if (!trackingId) {
          trackingId = generateId("trk");
          // First outbound flight starts active (DEPARTED -> climbs immediately into IN_FLIGHT!) so user sees live animation right away
          const initialStatus = segCounter === 0 ? "DEPARTED" : "SCHEDULED";
          const initialProgress = segCounter === 0 ? 4.0 : 0.0;
          const actualDep = segCounter === 0 ? seg.departureAt : null;

          const telemetry = computeSimulatedTelemetry({
            origin: seg.origin,
            destination: seg.destination,
            aircraft: seg.aircraft,
            status: initialStatus,
            progressExact: initialProgress,
            durationMinutes: seg.durationMinutes || 420,
            delayMinutes: 0,
            scheduledDeparture: seg.departureAt,
            scheduledArrival: seg.arrivalAt,
            actualDeparture: actualDep,
          });

          insertTracking.run(
            trackingId,
            seg.airlineCode,
            normalizedFlightNum,
            flightDate,
            seg.origin,
            seg.destination,
            seg.aircraft,
            initialStatus,
            seg.durationMinutes || 420,
            seg.departureAt,
            actualDep,
            seg.arrivalAt,
            telemetry.estimatedArrival,
            seg.originTerminal || "T1",
            gates[segCounter % gates.length],
            seg.destinationTerminal || "T2",
            gates[(segCounter + 2) % gates.length],
            `Carousel ${(segCounter % 8) + 2}`,
            Math.round(initialProgress),
            initialProgress,
            now,
            telemetry.currentLat,
            telemetry.currentLon,
            telemetry.altitudeFeet,
            telemetry.groundSpeedKnots,
            telemetry.headingDegrees,
            now
          );
        }

        insertLink.run(
          generateId("bf"),
          id,
          normalizedFlightNum,
          flightDate,
          trackingId
        );
        segCounter++;
      }
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return getBookingById(id)!;
}

export function listTrackingRecords(filters?: {
  flightNumber?: string;
  flightDate?: string;
  origin?: string;
  destination?: string;
}): FlightTrackingRecord[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: string[] = [];

  if (filters?.flightNumber?.trim()) {
    const clean = filters.flightNumber.replace(/\s+/g, "").toUpperCase();
    clauses.push("UPPER(REPLACE(flight_number, ' ', '')) = ?");
    params.push(clean);
  }
  if (filters?.flightDate?.trim()) {
    clauses.push("flight_date = ?");
    params.push(filters.flightDate.trim());
  }
  if (filters?.origin?.trim()) {
    clauses.push("UPPER(origin) = UPPER(?)");
    params.push(filters.origin.trim());
  }
  if (filters?.destination?.trim()) {
    clauses.push("UPPER(destination) = UPPER(?)");
    params.push(filters.destination.trim());
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT * FROM flight_tracking_records ${where} ORDER BY flight_date DESC, scheduled_departure ASC`
    )
    .all(...params) as unknown as RawTrackingRow[];

  return rows.map(hydrateTrackingRecord);
}

/**
 * Searches persistent tracking records; if a scheduled catalog flight is searched
 * on a date without an existing record, creates and persists a real tracking row
 * so simulated progress persists across refreshes!
 */
export function searchOrProvisionTrackingRecords(params: {
  flightNumber?: string;
  flightDate?: string;
  origin?: string;
  destination?: string;
}): FlightTrackingRecord[] {
  const direct = listTrackingRecords(params);
  if (direct.length > 0) return direct;

  // Provision persistent tracking rows from matching schedules if searching by flight or route
  if (
    params.flightNumber?.trim() ||
    (params.origin?.trim() && params.destination?.trim())
  ) {
    const schedules = listCatalogSchedules(true);
    const cleanNum = params.flightNumber?.replace(/\s+/g, "").toUpperCase();
    const targetDate = params.flightDate?.trim() || getTodayIsoDate();

    const matched = schedules.filter((s) => {
      if (cleanNum && s.flightNumber.toUpperCase() !== cleanNum) return false;
      if (params.origin?.trim() && s.origin !== params.origin.trim().toUpperCase())
        return false;
      if (
        params.destination?.trim() &&
        s.destination !== params.destination.trim().toUpperCase()
      )
        return false;
      return true;
    });

    if (matched.length > 0) {
      const db = getDb();
      const now = new Date().toISOString();
      const insertStmt = db.prepare(`
        INSERT OR IGNORE INTO flight_tracking_records (
          id, airline_code, flight_number, flight_date, origin, destination, aircraft,
          status, source_mode, duration_minutes, scheduled_departure, actual_departure,
          scheduled_arrival, estimated_arrival, actual_arrival, delay_minutes, delay_reason,
          departure_terminal, departure_gate, arrival_terminal, arrival_gate, baggage_claim,
          progress_percent, progress_exact, sim_auto_advance, sim_speed_multiplier,
          sim_last_tick_at, sim_phase_elapsed_sec, current_lat, current_lon,
          altitude_feet, ground_speed_knots, heading_degrees, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'IN_FLIGHT', 'SIMULATION', ?, ?, ?, ?, ?, NULL, 0, NULL, ?, 'B12', ?, 'C18', 'Carousel 4', 18, 18.0, 1, 60, ?, 0, ?, ?, ?, ?, ?, ?)
      `);

      for (const s of matched.slice(0, 6)) {
        const arrDate = addDaysToIsoDate(targetDate, s.arrivalDayOffset);
        const schedDep = `${targetDate}T${s.departureTime}:00`;
        const schedArr = `${arrDate}T${s.arrivalTime}:00`;
        const telemetry = computeSimulatedTelemetry({
          origin: s.origin,
          destination: s.destination,
          aircraft: s.aircraft,
          status: "IN_FLIGHT",
          progressExact: 18,
          durationMinutes: s.durationMinutes,
          delayMinutes: 0,
          scheduledDeparture: schedDep,
          scheduledArrival: schedArr,
          actualDeparture: schedDep,
        });
        insertStmt.run(
          generateId("trk"),
          s.airlineCode,
          s.flightNumber.toUpperCase(),
          targetDate,
          s.origin,
          s.destination,
          s.aircraft,
          s.durationMinutes,
          schedDep,
          schedDep,
          schedArr,
          telemetry.estimatedArrival,
          s.originTerminal,
          s.destinationTerminal,
          now,
          telemetry.currentLat,
          telemetry.currentLon,
          telemetry.altitudeFeet,
          telemetry.groundSpeedKnots,
          telemetry.headingDegrees,
          now
        );
      }
      return listTrackingRecords(params);
    }

    if (params.flightNumber?.trim() && params.flightDate?.trim()) {
      return listTrackingRecords({ flightNumber: params.flightNumber });
    }
  }

  return [];
}

export function findBookingsLinkedToFlight(
  flightNumber: string,
  flightDate: string,
  userId?: string | null,
  isAdmin?: boolean
): BookingRecord[] {
  const db = getDb();
  const cleanNum = flightNumber.replace(/\s+/g, "").toUpperCase();
  const rows = db
    .prepare(
      `
      SELECT DISTINCT b.*
      FROM bookings b
      JOIN booking_flights bf ON bf.booking_id = b.id
      WHERE UPPER(REPLACE(bf.flight_number, ' ', '')) = ?
        AND bf.flight_date = ?
        ${!isAdmin && userId ? "AND b.user_id = ?" : ""}
      ORDER BY b.created_at DESC
    `
    )
    .all(
      ...(!isAdmin && userId
        ? [cleanNum, flightDate, userId]
        : [cleanNum, flightDate])
    ) as unknown as BookingRow[];

  return hydrateBookings(rows);
}

export function listTravelDocumentsForUser(userId: string): TravelDocument[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT * FROM travel_documents WHERE user_id = ? ORDER BY created_at DESC"
    )
    .all(userId) as unknown as {
    id: string;
    user_id: string;
    label: string;
    document_type: "PASSPORT" | "NATIONAL_ID" | "VISA" | "KNOWN_TRAVELER";
    holder_first_name: string;
    holder_last_name: string;
    document_number_last4: string;
    issuing_country: string;
    nationality: string;
    date_of_birth: string | null;
    gender: string | null;
    expiry_date: string;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    label: r.label,
    documentType: r.document_type,
    holderFirstName: r.holder_first_name,
    holderLastName: r.holder_last_name,
    documentNumberMasked: maskFromLast4(r.document_number_last4) ?? "•••••",
    issuingCountry: r.issuing_country,
    nationality: r.nationality,
    dateOfBirth: r.date_of_birth,
    gender: r.gender,
    expiryDate: r.expiry_date,
    createdAt: r.created_at,
  }));
}

export function listCatalogSchedules(onlyActive = true): CatalogFlightSchedule[] {
  const db = getDb();
  const sql = onlyActive
    ? "SELECT * FROM flight_schedules WHERE active = 1 ORDER BY origin, destination, departure_time"
    : "SELECT * FROM flight_schedules ORDER BY origin, destination, departure_time";
  const rows = db.prepare(sql).all() as unknown as ScheduleRow[];
  return rows.map(mapScheduleRow);
}
