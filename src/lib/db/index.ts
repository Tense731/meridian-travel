import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { generateSimulatedTicketNumber } from "@/lib/security/crypto";
import { seedDatabaseIfNeeded } from "./seed";

let dbInstance: DatabaseSync | null = null;

function resolveDbPath(): string {
  if (process.env.MERIDIAN_DB_PATH?.trim()) {
    return path.resolve(process.env.MERIDIAN_DB_PATH.trim());
  }
  return path.join(process.cwd(), "data", "meridian.db");
}

function getColumnNames(db: DatabaseSync, tableName: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as unknown as Array<{
    name: string;
  }>;
  return new Set(rows.map((r) => r.name));
}

function migrateExistingTables(db: DatabaseSync): void {
  const now = new Date().toISOString();

  // Migrate bookings table cleanly if upgrading from earlier schema
  const bookingCols = getColumnNames(db, "bookings");
  if (!bookingCols.has("ticket_number")) {
    db.exec("ALTER TABLE bookings ADD COLUMN ticket_number TEXT");
  }
  db.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_ticket_number ON bookings(ticket_number)"
  );

  // Backfill ticket numbers & normalize simulation mode on any existing bookings
  const missingTicketRows = db
    .prepare(
      "SELECT id FROM bookings WHERE ticket_number IS NULL OR ticket_number = ''"
    )
    .all() as unknown as Array<{ id: string }>;
  const updateTicketStmt = db.prepare(
    "UPDATE bookings SET ticket_number = ?, source_mode = 'SIMULATION' WHERE id = ?"
  );
  for (const row of missingTicketRows) {
    updateTicketStmt.run(generateSimulatedTicketNumber(), row.id);
  }
  db.exec(
    `UPDATE bookings
     SET source_mode = 'SIMULATION',
         issuance_note = 'Issued by Meridian Travel. Digital booking reference and electronic flight itinerary.',
         payment_method = CASE
           WHEN payment_method LIKE '%Hold%' THEN 'Hold Reservation'
           WHEN payment_method LIKE '%Admin%' THEN 'Admin Operations Desk'
           ELSE 'Instant Digital Confirmation'
         END
     WHERE source_mode != 'SIMULATION'
        OR issuance_note LIKE '%Preview%'
        OR issuance_note LIKE '%GDS%'
        OR issuance_note LIKE '%Simulat%'
        OR payment_method LIKE '%Sandbox%'
        OR payment_method LIKE '%Simulat%'`
  );
  db.exec(
    `UPDATE bookings
     SET conditions_json = REPLACE(REPLACE(conditions_json, 'Flexible simulated ', 'Flexible '), 'Simulated ', '')
     WHERE conditions_json LIKE '%imulated%'`
  );
  db.exec(
    `UPDATE bookings
     SET conditions_json = REPLACE(conditions_json, 'Completed simulated ', 'Completed ')
     WHERE conditions_json LIKE '%Completed simulated %'`
  );

  // Migrate flight_tracking_records table cleanly for backend simulation persistence
  const trackCols = getColumnNames(db, "flight_tracking_records");
  if (!trackCols.has("duration_minutes")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 420"
    );
  }
  if (!trackCols.has("progress_exact")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN progress_exact REAL NOT NULL DEFAULT 0"
    );
    db.exec(
      "UPDATE flight_tracking_records SET progress_exact = progress_percent"
    );
  }
  if (!trackCols.has("sim_auto_advance")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN sim_auto_advance INTEGER NOT NULL DEFAULT 1"
    );
  }
  if (!trackCols.has("sim_speed_multiplier")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN sim_speed_multiplier REAL NOT NULL DEFAULT 60"
    );
  }
  if (!trackCols.has("sim_last_tick_at")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN sim_last_tick_at TEXT"
    );
    db.prepare(
      "UPDATE flight_tracking_records SET sim_last_tick_at = ? WHERE sim_last_tick_at IS NULL"
    ).run(now);
  }
  if (!trackCols.has("sim_phase_elapsed_sec")) {
    db.exec(
      "ALTER TABLE flight_tracking_records ADD COLUMN sim_phase_elapsed_sec REAL NOT NULL DEFAULT 0"
    );
  }

  // Normalize earlier status naming (EN_ROUTE -> IN_FLIGHT, DIVERTED -> DELAYED, PREVIEW_TEST -> SIMULATION)
  db.exec(
    "UPDATE flight_tracking_records SET status = 'IN_FLIGHT' WHERE status = 'EN_ROUTE'"
  );
  db.exec(
    "UPDATE flight_tracking_records SET status = 'DELAYED' WHERE status = 'DIVERTED'"
  );
  db.exec(
    "UPDATE flight_tracking_records SET source_mode = 'SIMULATION' WHERE source_mode != 'SIMULATION'"
  );
  db.exec(
    `UPDATE flight_tracking_records
     SET delay_reason = CASE
       WHEN delay_reason LIKE 'Simulated departure spacing%' THEN 'ATC departure spacing at JFK'
       WHEN delay_reason LIKE 'Simulated late inbound%' THEN 'Late inbound aircraft rotation from Frankfurt'
       WHEN delay_reason LIKE 'Simulated weather%' THEN 'Weather disruption — rebooking options available'
       WHEN delay_reason LIKE 'Simulated airspace%' THEN 'Airspace slot adjustment'
       WHEN delay_reason LIKE 'Simulated %' THEN UPPER(SUBSTR(delay_reason, 11, 1)) || SUBSTR(delay_reason, 12)
       ELSE delay_reason
     END
     WHERE delay_reason LIKE 'Simulated %'`
  );
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
      preferred_currency TEXT NOT NULL DEFAULT 'USD',
      preferred_cabin TEXT NOT NULL DEFAULT 'ECONOMY',
      home_airport TEXT,
      nationality TEXT,
      date_of_birth TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS travel_documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      label TEXT NOT NULL,
      document_type TEXT NOT NULL DEFAULT 'PASSPORT',
      holder_first_name TEXT NOT NULL,
      holder_last_name TEXT NOT NULL,
      document_number_enc TEXT NOT NULL,
      document_number_last4 TEXT NOT NULL,
      issuing_country TEXT NOT NULL,
      nationality TEXT NOT NULL,
      date_of_birth TEXT,
      gender TEXT,
      expiry_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_travel_docs_user ON travel_documents(user_id);

    CREATE TABLE IF NOT EXISTS flight_schedules (
      id TEXT PRIMARY KEY,
      airline_code TEXT NOT NULL,
      flight_number TEXT NOT NULL UNIQUE,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      arrival_day_offset INTEGER NOT NULL DEFAULT 0,
      duration_minutes INTEGER NOT NULL,
      aircraft TEXT NOT NULL,
      origin_terminal TEXT NOT NULL,
      destination_terminal TEXT NOT NULL,
      economy_price_usd REAL NOT NULL,
      premium_economy_price_usd REAL NOT NULL,
      business_price_usd REAL NOT NULL,
      first_price_usd REAL NOT NULL,
      seats_available INTEGER NOT NULL DEFAULT 18,
      baggage_checked_pieces INTEGER NOT NULL DEFAULT 1,
      baggage_checked_kg INTEGER NOT NULL DEFAULT 23,
      refundable INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_schedules_route ON flight_schedules(origin, destination, active);

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      booking_reference TEXT NOT NULL UNIQUE,
      ticket_number TEXT UNIQUE,
      verification_token TEXT NOT NULL UNIQUE,
      user_id TEXT,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      source_mode TEXT NOT NULL DEFAULT 'SIMULATION',
      airline_pnr TEXT,
      e_ticket_number TEXT,
      issuance_note TEXT NOT NULL,
      trip_type TEXT NOT NULL,
      cabin_class TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      payment_last4 TEXT,
      currency TEXT NOT NULL DEFAULT 'USD',
      base_fare_total REAL NOT NULL,
      taxes_and_fees_total REAL NOT NULL,
      service_fee_total REAL NOT NULL,
      grand_total REAL NOT NULL,
      baggage_json TEXT NOT NULL,
      conditions_json TEXT NOT NULL,
      slices_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_ref ON bookings(booking_reference);
    CREATE INDEX IF NOT EXISTS idx_bookings_token ON bookings(verification_token);

    CREATE TABLE IF NOT EXISTS passengers (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      passenger_type TEXT NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      date_of_birth TEXT NOT NULL,
      gender TEXT NOT NULL,
      nationality TEXT NOT NULL,
      passport_number_enc TEXT,
      passport_last4 TEXT,
      passport_issuing_country TEXT,
      passport_expiry TEXT,
      email TEXT,
      phone TEXT,
      seat_preference TEXT,
      seat_number TEXT,
      special_assistance_json TEXT NOT NULL DEFAULT '[]',
      special_assistance_notes TEXT,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_passengers_booking ON passengers(booking_id);
    CREATE INDEX IF NOT EXISTS idx_passengers_lastname ON passengers(last_name COLLATE NOCASE);

    CREATE TABLE IF NOT EXISTS flight_tracking_records (
      id TEXT PRIMARY KEY,
      airline_code TEXT NOT NULL,
      flight_number TEXT NOT NULL,
      flight_date TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      aircraft TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'SCHEDULED',
      source_mode TEXT NOT NULL DEFAULT 'SIMULATION',
      duration_minutes INTEGER NOT NULL DEFAULT 420,
      scheduled_departure TEXT NOT NULL,
      actual_departure TEXT,
      scheduled_arrival TEXT NOT NULL,
      estimated_arrival TEXT NOT NULL,
      actual_arrival TEXT,
      delay_minutes INTEGER NOT NULL DEFAULT 0,
      delay_reason TEXT,
      departure_terminal TEXT,
      departure_gate TEXT,
      arrival_terminal TEXT,
      arrival_gate TEXT,
      baggage_claim TEXT,
      progress_percent INTEGER NOT NULL DEFAULT 0,
      progress_exact REAL NOT NULL DEFAULT 0,
      sim_auto_advance INTEGER NOT NULL DEFAULT 1,
      sim_speed_multiplier REAL NOT NULL DEFAULT 60,
      sim_last_tick_at TEXT NOT NULL,
      sim_phase_elapsed_sec REAL NOT NULL DEFAULT 0,
      live_position_available INTEGER NOT NULL DEFAULT 0,
      current_lat REAL,
      current_lon REAL,
      altitude_feet INTEGER,
      ground_speed_knots INTEGER,
      heading_degrees INTEGER,
      updated_at TEXT NOT NULL,
      UNIQUE(flight_number, flight_date)
    );

    CREATE INDEX IF NOT EXISTS idx_tracking_lookup ON flight_tracking_records(flight_number, flight_date);
    CREATE INDEX IF NOT EXISTS idx_tracking_route ON flight_tracking_records(origin, destination, flight_date);

    CREATE TABLE IF NOT EXISTS booking_flights (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL,
      flight_number TEXT NOT NULL,
      flight_date TEXT NOT NULL,
      tracking_record_id TEXT,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      FOREIGN KEY (tracking_record_id) REFERENCES flight_tracking_records(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_booking_flights_booking ON booking_flights(booking_id);
    CREATE INDEX IF NOT EXISTS idx_booking_flights_num ON booking_flights(flight_number, flight_date);
  `);
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dbPath = resolveDbPath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  initializeSchema(db);
  migrateExistingTables(db);
  seedDatabaseIfNeeded(db);
  dbInstance = db;
  return dbInstance;
}
