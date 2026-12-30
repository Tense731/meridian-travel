import type { DatabaseSync } from "node:sqlite";
import {
  encryptSensitive,
  generateId,
  generateSecureToken,
  hashPassword,
} from "@/lib/security/crypto";
import { addDaysToIsoDate, getTodayIsoDate } from "@/lib/format";
import { getAirline, getAirport } from "@/data/aviation";
import type { FlightItinerarySlice } from "@/types";

interface SeedSchedule {
  airlineCode: string;
  flightNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  arrivalDayOffset: number;
  durationMinutes: number;
  aircraft: string;
  originTerminal: string;
  destinationTerminal: string;
  economy: number;
  premium: number;
  business: number;
  first: number;
  checkedPieces: number;
  refundable: boolean;
}

const SEED_SCHEDULES: SeedSchedule[] = [
  // Transatlantic JFK <-> LHR
  { airlineCode: "BA", flightNumber: "BA178", origin: "JFK", destination: "LHR", departureTime: "08:30", arrivalTime: "20:35", arrivalDayOffset: 0, durationMinutes: 425, aircraft: "Boeing 777-300ER", originTerminal: "T8", destinationTerminal: "T5", economy: 560, premium: 1180, business: 2640, first: 5400, checkedPieces: 1, refundable: true },
  { airlineCode: "BA", flightNumber: "BA112", origin: "JFK", destination: "LHR", departureTime: "18:30", arrivalTime: "06:30", arrivalDayOffset: 1, durationMinutes: 420, aircraft: "Airbus A350-1000", originTerminal: "T8", destinationTerminal: "T5", economy: 595, premium: 1240, business: 2790, first: 5650, checkedPieces: 1, refundable: true },
  { airlineCode: "VS", flightNumber: "VS4", origin: "JFK", destination: "LHR", departureTime: "19:55", arrivalTime: "07:55", arrivalDayOffset: 1, durationMinutes: 420, aircraft: "Airbus A330-900neo", originTerminal: "T4", destinationTerminal: "T3", economy: 540, premium: 1090, business: 2490, first: 4950, checkedPieces: 1, refundable: false },
  { airlineCode: "DL", flightNumber: "DL1", origin: "JFK", destination: "LHR", departureTime: "21:15", arrivalTime: "09:25", arrivalDayOffset: 1, durationMinutes: 430, aircraft: "Boeing 767-400ER", originTerminal: "T4", destinationTerminal: "T3", economy: 575, premium: 1150, business: 2590, first: 5100, checkedPieces: 1, refundable: false },
  { airlineCode: "BA", flightNumber: "BA117", origin: "LHR", destination: "JFK", departureTime: "08:25", arrivalTime: "11:15", arrivalDayOffset: 0, durationMinutes: 470, aircraft: "Boeing 777-300ER", originTerminal: "T5", destinationTerminal: "T8", economy: 545, premium: 1140, business: 2580, first: 5300, checkedPieces: 1, refundable: true },
  { airlineCode: "VS", flightNumber: "VS45", origin: "LHR", destination: "JFK", departureTime: "14:10", arrivalTime: "17:05", arrivalDayOffset: 0, durationMinutes: 475, aircraft: "Airbus A350-1000", originTerminal: "T3", destinationTerminal: "T4", economy: 525, premium: 1080, business: 2460, first: 4900, checkedPieces: 1, refundable: false },
  { airlineCode: "UA", flightNumber: "UA901", origin: "LHR", destination: "JFK", departureTime: "16:35", arrivalTime: "19:25", arrivalDayOffset: 0, durationMinutes: 470, aircraft: "Boeing 787-9 Dreamliner", originTerminal: "T2", destinationTerminal: "T4", economy: 560, premium: 1170, business: 2620, first: 5150, checkedPieces: 1, refundable: true },

  // Transatlantic JFK <-> CDG, FRA, AMS, ZRH
  { airlineCode: "AF", flightNumber: "AF7", origin: "JFK", destination: "CDG", departureTime: "19:00", arrivalTime: "08:25", arrivalDayOffset: 1, durationMinutes: 445, aircraft: "Boeing 777-300ER", originTerminal: "T1", destinationTerminal: "T2E", economy: 565, premium: 1190, business: 2720, first: 5800, checkedPieces: 1, refundable: true },
  { airlineCode: "AF", flightNumber: "AF6", origin: "CDG", destination: "JFK", departureTime: "14:20", arrivalTime: "16:45", arrivalDayOffset: 0, durationMinutes: 505, aircraft: "Airbus A350-900", originTerminal: "T2E", destinationTerminal: "T1", economy: 555, premium: 1165, business: 2690, first: 5700, checkedPieces: 1, refundable: true },
  { airlineCode: "LH", flightNumber: "LH401", origin: "JFK", destination: "FRA", departureTime: "16:05", arrivalTime: "05:45", arrivalDayOffset: 1, durationMinutes: 460, aircraft: "Boeing 747-8i", originTerminal: "T1", destinationTerminal: "T1", economy: 585, premium: 1210, business: 2760, first: 5900, checkedPieces: 1, refundable: true },
  { airlineCode: "LH", flightNumber: "LH400", origin: "FRA", destination: "JFK", departureTime: "11:00", arrivalTime: "13:50", arrivalDayOffset: 0, durationMinutes: 530, aircraft: "Boeing 747-8i", originTerminal: "T1", destinationTerminal: "T1", economy: 575, premium: 1195, business: 2720, first: 5850, checkedPieces: 1, refundable: true },
  { airlineCode: "KL", flightNumber: "KL642", origin: "JFK", destination: "AMS", departureTime: "17:45", arrivalTime: "07:10", arrivalDayOffset: 1, durationMinutes: 445, aircraft: "Boeing 787-10 Dreamliner", originTerminal: "T4", destinationTerminal: "T2", economy: 550, premium: 1120, business: 2540, first: 4950, checkedPieces: 1, refundable: false },
  { airlineCode: "KL", flightNumber: "KL641", origin: "AMS", destination: "JFK", departureTime: "13:25", arrivalTime: "15:55", arrivalDayOffset: 0, durationMinutes: 510, aircraft: "Boeing 787-10 Dreamliner", originTerminal: "T2", destinationTerminal: "T4", economy: 545, premium: 1110, business: 2520, first: 4900, checkedPieces: 1, refundable: false },
  { airlineCode: "LX", flightNumber: "LX15", origin: "JFK", destination: "ZRH", departureTime: "20:55", arrivalTime: "10:40", arrivalDayOffset: 1, durationMinutes: 465, aircraft: "Airbus A330-300", originTerminal: "T4", destinationTerminal: "Dock E", economy: 615, premium: 1290, business: 2890, first: 6100, checkedPieces: 1, refundable: true },

  // Intra-Europe Hubs
  { airlineCode: "BA", flightNumber: "BA308", origin: "LHR", destination: "CDG", departureTime: "10:15", arrivalTime: "12:35", arrivalDayOffset: 0, durationMinutes: 80, aircraft: "Airbus A320neo", originTerminal: "T5", destinationTerminal: "T2C", economy: 145, premium: 260, business: 440, first: 780, checkedPieces: 1, refundable: false },
  { airlineCode: "AF", flightNumber: "AF1681", origin: "LHR", destination: "CDG", departureTime: "14:40", arrivalTime: "17:00", arrivalDayOffset: 0, durationMinutes: 80, aircraft: "Airbus A220-300", originTerminal: "T4", destinationTerminal: "T2E", economy: 155, premium: 275, business: 460, first: 820, checkedPieces: 1, refundable: true },
  { airlineCode: "AF", flightNumber: "AF1680", origin: "CDG", destination: "LHR", departureTime: "09:15", arrivalTime: "09:35", arrivalDayOffset: 0, durationMinutes: 80, aircraft: "Airbus A220-300", originTerminal: "T2E", destinationTerminal: "T4", economy: 150, premium: 265, business: 445, first: 790, checkedPieces: 1, refundable: true },
  { airlineCode: "LH", flightNumber: "LH904", origin: "FRA", destination: "LHR", departureTime: "09:00", arrivalTime: "09:45", arrivalDayOffset: 0, durationMinutes: 105, aircraft: "Airbus A321neo", originTerminal: "T1", destinationTerminal: "T2", economy: 165, premium: 290, business: 490, first: 850, checkedPieces: 1, refundable: true },
  { airlineCode: "LH", flightNumber: "LH905", origin: "LHR", destination: "FRA", departureTime: "11:30", arrivalTime: "14:05", arrivalDayOffset: 0, durationMinutes: 95, aircraft: "Airbus A321neo", originTerminal: "T2", destinationTerminal: "T1", economy: 160, premium: 285, business: 485, first: 840, checkedPieces: 1, refundable: true },

  // Europe / US <-> Middle East
  { airlineCode: "EK", flightNumber: "EK2", origin: "LHR", destination: "DXB", departureTime: "13:40", arrivalTime: "00:40", arrivalDayOffset: 1, durationMinutes: 420, aircraft: "Airbus A380-800", originTerminal: "T3", destinationTerminal: "T3", economy: 640, premium: 1120, business: 2950, first: 6400, checkedPieces: 2, refundable: true },
  { airlineCode: "EK", flightNumber: "EK1", origin: "DXB", destination: "LHR", departureTime: "07:45", arrivalTime: "11:40", arrivalDayOffset: 0, durationMinutes: 475, aircraft: "Airbus A380-800", originTerminal: "T3", destinationTerminal: "T3", economy: 620, premium: 1100, business: 2890, first: 6300, checkedPieces: 2, refundable: true },
  { airlineCode: "BA", flightNumber: "BA107", origin: "LHR", destination: "DXB", departureTime: "12:50", arrivalTime: "23:55", arrivalDayOffset: 0, durationMinutes: 425, aircraft: "Boeing 787-10 Dreamliner", originTerminal: "T5", destinationTerminal: "T1", economy: 615, premium: 1150, business: 2810, first: 5900, checkedPieces: 1, refundable: false },
  { airlineCode: "EK", flightNumber: "EK202", origin: "JFK", destination: "DXB", departureTime: "23:00", arrivalTime: "19:45", arrivalDayOffset: 1, durationMinutes: 765, aircraft: "Airbus A380-800", originTerminal: "T4", destinationTerminal: "T3", economy: 890, premium: 1680, business: 4120, first: 8900, checkedPieces: 2, refundable: true },
  { airlineCode: "EK", flightNumber: "EK201", origin: "DXB", destination: "JFK", departureTime: "08:30", arrivalTime: "14:25", arrivalDayOffset: 0, durationMinutes: 835, aircraft: "Airbus A380-800", originTerminal: "T3", destinationTerminal: "T4", economy: 870, premium: 1650, business: 4050, first: 8750, checkedPieces: 2, refundable: true },
  { airlineCode: "QR", flightNumber: "QR4", origin: "LHR", destination: "DOH", departureTime: "14:15", arrivalTime: "00:05", arrivalDayOffset: 1, durationMinutes: 410, aircraft: "Boeing 777-300ER (Qsuite)", originTerminal: "T4", destinationTerminal: "Concourse A", economy: 610, premium: 1190, business: 3050, first: 6200, checkedPieces: 2, refundable: true },
  { airlineCode: "QR", flightNumber: "QR3", origin: "DOH", destination: "LHR", departureTime: "08:05", arrivalTime: "12:35", arrivalDayOffset: 0, durationMinutes: 450, aircraft: "Boeing 777-300ER (Qsuite)", originTerminal: "Concourse A", destinationTerminal: "T4", economy: 605, premium: 1170, business: 2990, first: 6100, checkedPieces: 2, refundable: true },
  { airlineCode: "EK", flightNumber: "EK74", origin: "CDG", destination: "DXB", departureTime: "14:30", arrivalTime: "00:15", arrivalDayOffset: 1, durationMinutes: 405, aircraft: "Airbus A380-800", originTerminal: "T2C", destinationTerminal: "T3", economy: 630, premium: 1140, business: 2880, first: 6250, checkedPieces: 2, refundable: true },
  { airlineCode: "TK", flightNumber: "TK2", origin: "JFK", destination: "IST", departureTime: "18:45", arrivalTime: "11:45", arrivalDayOffset: 1, durationMinutes: 600, aircraft: "Boeing 787-9 Dreamliner", originTerminal: "T1", destinationTerminal: "Main Terminal", economy: 670, premium: 1280, business: 2850, first: 5600, checkedPieces: 2, refundable: true },

  // West Africa Corridors
  { airlineCode: "BA", flightNumber: "BA75", origin: "LHR", destination: "LOS", departureTime: "11:15", arrivalTime: "18:55", arrivalDayOffset: 0, durationMinutes: 400, aircraft: "Airbus A350-1000", originTerminal: "T5", destinationTerminal: "T2", economy: 785, premium: 1420, business: 3150, first: 6100, checkedPieces: 2, refundable: true },
  { airlineCode: "BA", flightNumber: "BA74", origin: "LOS", destination: "LHR", departureTime: "22:55", arrivalTime: "05:30", arrivalDayOffset: 1, durationMinutes: 395, aircraft: "Airbus A350-1000", originTerminal: "T2", destinationTerminal: "T5", economy: 780, premium: 1390, business: 3120, first: 6050, checkedPieces: 2, refundable: true },
  { airlineCode: "VS", flightNumber: "VS412", origin: "LOS", destination: "LHR", departureTime: "10:15", arrivalTime: "16:50", arrivalDayOffset: 0, durationMinutes: 395, aircraft: "Airbus A330-900neo", originTerminal: "T2", destinationTerminal: "T3", economy: 745, premium: 1320, business: 2940, first: 5600, checkedPieces: 2, refundable: false },
  { airlineCode: "EK", flightNumber: "EK784", origin: "LOS", destination: "DXB", departureTime: "17:30", arrivalTime: "04:15", arrivalDayOffset: 1, durationMinutes: 465, aircraft: "Boeing 777-300ER", originTerminal: "T2", destinationTerminal: "T3", economy: 760, premium: 1380, business: 3190, first: 6450, checkedPieces: 2, refundable: true },
  { airlineCode: "QR", flightNumber: "QR1408", origin: "LOS", destination: "DOH", departureTime: "19:40", arrivalTime: "05:50", arrivalDayOffset: 1, durationMinutes: 490, aircraft: "Boeing 787-8 Dreamliner", originTerminal: "T2", destinationTerminal: "Concourse B", economy: 735, premium: 1350, business: 3090, first: 6150, checkedPieces: 2, refundable: true },

  // Asia Pacific Corridors
  { airlineCode: "NH", flightNumber: "NH212", origin: "LHR", destination: "HND", departureTime: "19:00", arrivalTime: "17:20", arrivalDayOffset: 1, durationMinutes: 800, aircraft: "Boeing 777-300ER", originTerminal: "T2", destinationTerminal: "T3", economy: 890, premium: 1690, business: 4250, first: 8800, checkedPieces: 2, refundable: true },
  { airlineCode: "NH", flightNumber: "NH211", origin: "HND", destination: "LHR", departureTime: "11:20", arrivalTime: "15:55", arrivalDayOffset: 0, durationMinutes: 815, aircraft: "Boeing 777-300ER", originTerminal: "T3", destinationTerminal: "T2", economy: 875, premium: 1660, business: 4180, first: 8650, checkedPieces: 2, refundable: true },
  { airlineCode: "BA", flightNumber: "BA7", origin: "LHR", destination: "HND", departureTime: "09:10", arrivalTime: "07:35", arrivalDayOffset: 1, durationMinutes: 805, aircraft: "Airbus A350-1000", originTerminal: "T5", destinationTerminal: "T3", economy: 915, premium: 1740, business: 4320, first: 8950, checkedPieces: 2, refundable: false },
  { airlineCode: "NH", flightNumber: "NH109", origin: "JFK", destination: "HND", departureTime: "16:55", arrivalTime: "21:15", arrivalDayOffset: 1, durationMinutes: 860, aircraft: "Boeing 777-300ER", originTerminal: "T7", destinationTerminal: "T3", economy: 940, premium: 1790, business: 4480, first: 9200, checkedPieces: 2, refundable: true },
  { airlineCode: "SQ", flightNumber: "SQ317", origin: "LHR", destination: "SIN", departureTime: "11:25", arrivalTime: "07:30", arrivalDayOffset: 1, durationMinutes: 785, aircraft: "Airbus A380-800", originTerminal: "T2", destinationTerminal: "T3", economy: 845, premium: 1620, business: 3980, first: 8400, checkedPieces: 2, refundable: true },
  { airlineCode: "SQ", flightNumber: "SQ308", origin: "SIN", destination: "LHR", departureTime: "09:00", arrivalTime: "15:20", arrivalDayOffset: 0, durationMinutes: 800, aircraft: "Airbus A350-900", originTerminal: "T3", destinationTerminal: "T2", economy: 830, premium: 1590, business: 3920, first: 8250, checkedPieces: 2, refundable: true },
  { airlineCode: "SQ", flightNumber: "SQ23", origin: "JFK", destination: "SIN", departureTime: "22:30", arrivalTime: "05:20", arrivalDayOffset: 2, durationMinutes: 1130, aircraft: "Airbus A350-900ULR", originTerminal: "T4", destinationTerminal: "T3", economy: 1090, premium: 1890, business: 4650, first: 9400, checkedPieces: 2, refundable: true },
  { airlineCode: "EK", flightNumber: "EK354", origin: "DXB", destination: "SIN", departureTime: "03:15", arrivalTime: "14:45", arrivalDayOffset: 0, durationMinutes: 450, aircraft: "Boeing 777-300ER", originTerminal: "T3", destinationTerminal: "T1", economy: 510, premium: 980, business: 2350, first: 5100, checkedPieces: 2, refundable: true },
  { airlineCode: "EK", flightNumber: "EK312", origin: "DXB", destination: "HND", departureTime: "07:45", arrivalTime: "22:25", arrivalDayOffset: 0, durationMinutes: 580, aircraft: "Boeing 777-300ER", originTerminal: "T3", destinationTerminal: "T3", economy: 680, premium: 1290, business: 3180, first: 6800, checkedPieces: 2, refundable: true },
  { airlineCode: "SQ", flightNumber: "SQ634", origin: "SIN", destination: "HND", departureTime: "14:05", arrivalTime: "21:55", arrivalDayOffset: 0, durationMinutes: 410, aircraft: "Airbus A350-900", originTerminal: "T3", destinationTerminal: "T3", economy: 495, premium: 940, business: 2150, first: 4600, checkedPieces: 2, refundable: true },
  { airlineCode: "QF", flightNumber: "QF2", origin: "SIN", destination: "SYD", departureTime: "19:30", arrivalTime: "06:10", arrivalDayOffset: 1, durationMinutes: 460, aircraft: "Airbus A380-800", originTerminal: "T1", destinationTerminal: "T1 International", economy: 560, premium: 1090, business: 2790, first: 5900, checkedPieces: 2, refundable: true },
  { airlineCode: "UA", flightNumber: "UA515", origin: "JFK", destination: "LAX", departureTime: "09:00", arrivalTime: "12:25", arrivalDayOffset: 0, durationMinutes: 385, aircraft: "Boeing 787-10 Dreamliner", originTerminal: "T4", destinationTerminal: "T7", economy: 245, premium: 490, business: 980, first: 1850, checkedPieces: 1, refundable: false },
  { airlineCode: "NH", flightNumber: "NH105", origin: "LAX", destination: "HND", departureTime: "12:15", arrivalTime: "16:30", arrivalDayOffset: 1, durationMinutes: 675, aircraft: "Boeing 787-9 Dreamliner", originTerminal: "TBIT", destinationTerminal: "T3", economy: 790, premium: 1490, business: 3690, first: 7900, checkedPieces: 2, refundable: true },
];

function makeSlice(
  schedule: SeedSchedule,
  date: string,
  sliceIndex: number,
  label: string,
  cabinClass: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST"
): FlightItinerarySlice {
  const airline = getAirline(schedule.airlineCode);
  const orig = getAirport(schedule.origin);
  const dest = getAirport(schedule.destination);
  const arrDate = addDaysToIsoDate(date, schedule.arrivalDayOffset);
  const departureAt = `${date}T${schedule.departureTime}:00`;
  const arrivalAt = `${arrDate}T${schedule.arrivalTime}:00`;
  return {
    sliceIndex,
    label,
    origin: schedule.origin,
    destination: schedule.destination,
    departureAt,
    arrivalAt,
    totalDurationMinutes: schedule.durationMinutes,
    stops: 0,
    segments: [
      {
        segmentId: `${schedule.flightNumber}-${date}`,
        airlineCode: schedule.airlineCode,
        airlineName: airline?.name ?? schedule.airlineCode,
        flightNumber: schedule.flightNumber,
        aircraft: schedule.aircraft,
        origin: schedule.origin,
        originName: orig?.name ?? schedule.origin,
        originCity: orig?.city ?? schedule.origin,
        originTerminal: schedule.originTerminal,
        destination: schedule.destination,
        destinationName: dest?.name ?? schedule.destination,
        destinationCity: dest?.city ?? schedule.destination,
        destinationTerminal: schedule.destinationTerminal,
        departureAt,
        arrivalAt,
        durationMinutes: schedule.durationMinutes,
        cabinClass,
        bookingClass: cabinClass === "BUSINESS" ? "J" : cabinClass === "FIRST" ? "F" : "Y",
      },
    ],
  };
}

export function seedDatabaseIfNeeded(db: DatabaseSync): void {
  const userCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM users")
    .get() as { cnt: number };
  if (userCountRow && userCountRow.cnt > 0) {
    return;
  }

  const now = new Date().toISOString();
  const today = getTodayIsoDate();

  // 1. Seed Users
  const customerId = "usr_demo_customer";
  const customer2Id = "usr_amara_okafor";
  const adminId = "usr_demo_admin";

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, email, password_hash, full_name, phone, role,
      preferred_currency, preferred_cabin, home_airport, nationality, date_of_birth,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run(
    customerId,
    "alex.morgan@meridian-demo.example",
    hashPassword("Traveler2026!"),
    "Alex Morgan",
    "+1 212 555 0194",
    "CUSTOMER",
    "USD",
    "BUSINESS",
    "JFK",
    "United States",
    "1989-06-14",
    now,
    now
  );

  insertUser.run(
    customer2Id,
    "amara.okafor@meridian-demo.example",
    hashPassword("Traveler2026!"),
    "Amara Okafor",
    "+234 809 555 0142",
    "CUSTOMER",
    "USD",
    "ECONOMY",
    "LOS",
    "Nigeria",
    "1992-11-03",
    now,
    now
  );

  insertUser.run(
    adminId,
    "admin@meridian-demo.example",
    hashPassword("MeridianAdmin2026!"),
    "Claire Vance (Operations Admin)",
    "+44 20 7946 0821",
    "ADMIN",
    "USD",
    "BUSINESS",
    "LHR",
    "United Kingdom",
    "1984-03-22",
    now,
    now
  );

  // 2. Seed Travel Documents
  const insertDoc = db.prepare(`
    INSERT INTO travel_documents (
      id, user_id, label, document_type, holder_first_name, holder_last_name,
      document_number_enc, document_number_last4, issuing_country, nationality,
      date_of_birth, gender, expiry_date, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertDoc.run(
    "doc_alex_passport",
    customerId,
    "US International Passport",
    "PASSPORT",
    "Alex",
    "Morgan",
    encryptSensitive("584920174")!,
    "0174",
    "United States",
    "United States",
    "1989-06-14",
    "MALE",
    "2031-08-19",
    now
  );

  insertDoc.run(
    "doc_amara_passport",
    customer2Id,
    "Nigerian Standard Passport",
    "PASSPORT",
    "Amara",
    "Okafor",
    encryptSensitive("A09482716")!,
    "2716",
    "Nigeria",
    "Nigeria",
    "1992-11-03",
    "FEMALE",
    "2030-05-11",
    now
  );

  // 3. Seed Flight Schedules
  const insertSchedule = db.prepare(`
    INSERT INTO flight_schedules (
      id, airline_code, flight_number, origin, destination,
      departure_time, arrival_time, arrival_day_offset, duration_minutes,
      aircraft, origin_terminal, destination_terminal,
      economy_price_usd, premium_economy_price_usd, business_price_usd, first_price_usd,
      seats_available, baggage_checked_pieces, baggage_checked_kg, refundable, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const s of SEED_SCHEDULES) {
    insertSchedule.run(
      `sch_${s.flightNumber.toLowerCase()}`,
      s.airlineCode,
      s.flightNumber,
      s.origin,
      s.destination,
      s.departureTime,
      s.arrivalTime,
      s.arrivalDayOffset,
      s.durationMinutes,
      s.aircraft,
      s.originTerminal,
      s.destinationTerminal,
      s.economy,
      s.premium,
      s.business,
      s.first,
      14,
      s.checkedPieces,
      23,
      s.refundable ? 1 : 0,
      now
    );
  }

  // 4. Seed Simulated Live Flight Tracking Records
  const insertTracking = db.prepare(`
    INSERT INTO flight_tracking_records (
      id, airline_code, flight_number, flight_date, origin, destination, aircraft,
      status, source_mode, duration_minutes, scheduled_departure, actual_departure,
      scheduled_arrival, estimated_arrival, actual_arrival, delay_minutes, delay_reason,
      departure_terminal, departure_gate, arrival_terminal, arrival_gate, baggage_claim,
      progress_percent, progress_exact, sim_auto_advance, sim_speed_multiplier,
      sim_last_tick_at, sim_phase_elapsed_sec, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SIMULATION', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);

  const dPlus3 = addDaysToIsoDate(today, 3);
  const dPlus10 = addDaysToIsoDate(today, 10);
  const dPlus5 = addDaysToIsoDate(today, 5);
  const dMinus18 = addDaysToIsoDate(today, -18);

  const trackingSeeds = [
    {
      id: "trk_ba178_today",
      airlineCode: "BA",
      flightNumber: "BA178",
      flightDate: today,
      origin: "JFK",
      destination: "LHR",
      aircraft: "Boeing 777-300ER",
      status: "IN_FLIGHT",
      duration: 425,
      schedDep: `${today}T08:30:00`,
      actDep: `${today}T08:35:00`,
      schedArr: `${today}T20:35:00`,
      estArr: `${today}T20:40:00`,
      actArr: null,
      delayMin: 5,
      delayReason: "ATC departure spacing at JFK",
      depTerm: "T8",
      depGate: "B14",
      arrTerm: "T5",
      arrGate: "C58",
      bag: "Carousel 6",
      progress: 42,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_ek202_today",
      airlineCode: "EK",
      flightNumber: "EK202",
      flightDate: today,
      origin: "JFK",
      destination: "DXB",
      aircraft: "Airbus A380-800",
      status: "BOARDING",
      duration: 765,
      schedDep: `${today}T23:00:00`,
      actDep: null,
      schedArr: `${addDaysToIsoDate(today, 1)}T19:45:00`,
      estArr: `${addDaysToIsoDate(today, 1)}T19:45:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T4",
      depGate: "A6",
      arrTerm: "T3",
      arrGate: "A12",
      bag: "Belt 4",
      progress: 0,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_lh401_today",
      airlineCode: "LH",
      flightNumber: "LH401",
      flightDate: today,
      origin: "JFK",
      destination: "FRA",
      aircraft: "Boeing 747-8i",
      status: "DELAYED",
      duration: 460,
      schedDep: `${today}T16:05:00`,
      actDep: null,
      schedArr: `${addDaysToIsoDate(today, 1)}T05:45:00`,
      estArr: `${addDaysToIsoDate(today, 1)}T06:30:00`,
      actArr: null,
      delayMin: 45,
      delayReason: "Late inbound aircraft rotation from Frankfurt",
      depTerm: "T1",
      depGate: "4",
      arrTerm: "T1",
      arrGate: "Z52",
      bag: "Hall B — Belt 11",
      progress: 0,
      auto: 1,
      speed: 45,
    },
    {
      id: "trk_sq317_today",
      airlineCode: "SQ",
      flightNumber: "SQ317",
      flightDate: today,
      origin: "LHR",
      destination: "SIN",
      aircraft: "Airbus A380-800",
      status: "IN_FLIGHT",
      duration: 785,
      schedDep: `${today}T11:25:00`,
      actDep: `${today}T11:28:00`,
      schedArr: `${addDaysToIsoDate(today, 1)}T07:30:00`,
      estArr: `${addDaysToIsoDate(today, 1)}T07:33:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T2",
      depGate: "B44",
      arrTerm: "T3",
      arrGate: "A3",
      bag: "Belt 42",
      progress: 34,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_af7_today",
      airlineCode: "AF",
      flightNumber: "AF7",
      flightDate: today,
      origin: "JFK",
      destination: "CDG",
      aircraft: "Boeing 777-300ER",
      status: "LANDED",
      duration: 445,
      schedDep: `${today}T19:00:00`,
      actDep: `${today}T19:06:00`,
      schedArr: `${addDaysToIsoDate(today, 1)}T08:25:00`,
      estArr: `${addDaysToIsoDate(today, 1)}T08:31:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T1",
      depGate: "7",
      arrTerm: "T2E",
      arrGate: "M28",
      bag: "Belt 24",
      progress: 97,
      auto: 1,
      speed: 45,
    },
    {
      id: "trk_ba74_today",
      airlineCode: "BA",
      flightNumber: "BA74",
      flightDate: today,
      origin: "LOS",
      destination: "LHR",
      aircraft: "Airbus A350-1000",
      status: "DEPARTED",
      duration: 395,
      schedDep: `${today}T22:55:00`,
      actDep: `${today}T22:55:00`,
      schedArr: `${addDaysToIsoDate(today, 1)}T05:30:00`,
      estArr: `${addDaysToIsoDate(today, 1)}T05:30:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T2",
      depGate: "D4",
      arrTerm: "T5",
      arrGate: "B38",
      bag: "Carousel 8",
      progress: 5,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_ua901_today",
      airlineCode: "UA",
      flightNumber: "UA901",
      flightDate: today,
      origin: "LHR",
      destination: "JFK",
      aircraft: "Boeing 787-9 Dreamliner",
      status: "CANCELLED",
      duration: 470,
      schedDep: `${today}T16:35:00`,
      actDep: null,
      schedArr: `${today}T19:25:00`,
      estArr: `${today}T19:25:00`,
      actArr: null,
      delayMin: 0,
      delayReason: "Weather disruption — rebooking options available",
      depTerm: "T2",
      depGate: "B36",
      arrTerm: "T4",
      arrGate: null,
      bag: null,
      progress: 0,
      auto: 0,
      speed: 0,
    },
    {
      id: "trk_ba178_upcoming",
      airlineCode: "BA",
      flightNumber: "BA178",
      flightDate: dPlus3,
      origin: "JFK",
      destination: "LHR",
      aircraft: "Boeing 777-300ER",
      status: "IN_FLIGHT",
      duration: 425,
      schedDep: `${dPlus3}T08:30:00`,
      actDep: `${dPlus3}T08:30:00`,
      schedArr: `${dPlus3}T20:35:00`,
      estArr: `${dPlus3}T20:35:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T8",
      depGate: "B14",
      arrTerm: "T5",
      arrGate: "C56",
      bag: "Carousel 5",
      progress: 28,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_ba117_upcoming",
      airlineCode: "BA",
      flightNumber: "BA117",
      flightDate: dPlus10,
      origin: "LHR",
      destination: "JFK",
      aircraft: "Boeing 777-300ER",
      status: "SCHEDULED",
      duration: 470,
      schedDep: `${dPlus10}T08:25:00`,
      actDep: null,
      schedArr: `${dPlus10}T11:15:00`,
      estArr: `${dPlus10}T11:15:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T5",
      depGate: "B42",
      arrTerm: "T8",
      arrGate: "10",
      bag: "TBA",
      progress: 0,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_ba74_upcoming",
      airlineCode: "BA",
      flightNumber: "BA74",
      flightDate: dPlus5,
      origin: "LOS",
      destination: "LHR",
      aircraft: "Airbus A350-1000",
      status: "DELAYED",
      duration: 395,
      schedDep: `${dPlus5}T22:55:00`,
      actDep: null,
      schedArr: `${addDaysToIsoDate(dPlus5, 1)}T05:30:00`,
      estArr: `${addDaysToIsoDate(dPlus5, 1)}T06:05:00`,
      actArr: null,
      delayMin: 35,
      delayReason: "Airspace slot adjustment",
      depTerm: "T2",
      depGate: "D4",
      arrTerm: "T5",
      arrGate: "B38",
      bag: "TBA",
      progress: 0,
      auto: 1,
      speed: 45,
    },
    {
      id: "trk_ek2_upcoming",
      airlineCode: "EK",
      flightNumber: "EK2",
      flightDate: dPlus5,
      origin: "LHR",
      destination: "DXB",
      aircraft: "Airbus A380-800",
      status: "BOARDING",
      duration: 420,
      schedDep: `${dPlus5}T13:40:00`,
      actDep: null,
      schedArr: `${addDaysToIsoDate(dPlus5, 1)}T00:40:00`,
      estArr: `${addDaysToIsoDate(dPlus5, 1)}T00:40:00`,
      actArr: null,
      delayMin: 0,
      delayReason: null,
      depTerm: "T3",
      depGate: "G7",
      arrTerm: "T3",
      arrGate: "A14",
      bag: "Belt 9",
      progress: 0,
      auto: 1,
      speed: 60,
    },
    {
      id: "trk_nh212_past",
      airlineCode: "NH",
      flightNumber: "NH212",
      flightDate: dMinus18,
      origin: "LHR",
      destination: "HND",
      aircraft: "Boeing 777-300ER",
      status: "ARRIVED",
      duration: 800,
      schedDep: `${dMinus18}T19:00:00`,
      actDep: `${dMinus18}T19:05:00`,
      schedArr: `${addDaysToIsoDate(dMinus18, 1)}T17:20:00`,
      estArr: `${addDaysToIsoDate(dMinus18, 1)}T17:25:00`,
      actArr: `${addDaysToIsoDate(dMinus18, 1)}T17:25:00`,
      delayMin: 0,
      delayReason: null,
      depTerm: "T2",
      depGate: "B46",
      arrTerm: "T3",
      arrGate: "110",
      bag: "Carousel 3",
      progress: 100,
      auto: 0,
      speed: 0,
    },
  ];

  for (const t of trackingSeeds) {
    insertTracking.run(
      t.id,
      t.airlineCode,
      t.flightNumber,
      t.flightDate,
      t.origin,
      t.destination,
      t.aircraft,
      t.status,
      t.duration,
      t.schedDep,
      t.actDep,
      t.schedArr,
      t.estArr,
      t.actArr,
      t.delayMin,
      t.delayReason,
      t.depTerm,
      t.depGate,
      t.arrTerm,
      t.arrGate,
      t.bag,
      t.progress,
      t.progress,
      t.auto,
      t.speed,
      now,
      now
    );
  }

  // 5. Seed Sample Simulated Bookings
  const scheduleByNum = new Map(SEED_SCHEDULES.map((s) => [s.flightNumber, s]));

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      id, booking_reference, ticket_number, verification_token, user_id, status, source_mode,
      airline_pnr, e_ticket_number, issuance_note, trip_type, cabin_class,
      contact_email, contact_phone, payment_method, payment_status, payment_last4,
      currency, base_fare_total, taxes_and_fees_total, service_fee_total, grand_total,
      baggage_json, conditions_json, slices_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'SIMULATION', NULL, NULL, ?, ?, ?, ?, ?, ?, 'SIMULATED_NO_PAYMENT', NULL, 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPassenger = db.prepare(`
    INSERT INTO passengers (
      id, booking_id, passenger_type, first_name, last_name, date_of_birth, gender,
      nationality, passport_number_enc, passport_last4, passport_issuing_country,
      passport_expiry, email, phone, seat_preference, seat_number,
      special_assistance_json, special_assistance_notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertBookingFlight = db.prepare(`
    INSERT INTO booking_flights (id, booking_id, flight_number, flight_date, tracking_record_id)
    VALUES (?, ?, ?, ?, ?)
  `);

  const simNote =
    "Issued by Meridian Travel. Digital booking reference and electronic flight itinerary.";

  // Booking 1: Round-Trip JFK <-> LHR for Alex Morgan
  const b1Id = "bkg_demo_001";
  const b1Slices = [
    makeSlice(scheduleByNum.get("BA178")!, dPlus3, 0, "Outbound", "BUSINESS"),
    makeSlice(scheduleByNum.get("BA117")!, dPlus10, 1, "Return", "BUSINESS"),
  ];
  insertBooking.run(
    b1Id,
    "MRD-7K4P9Q",
    "MRD-TKT-125-7048291",
    "mrd_verify_demo_7k4p9q_transatlantic",
    customerId,
    "CONFIRMED",
    simNote,
    "round-trip",
    "BUSINESS",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "Instant Digital Confirmation",
    4820,
    680,
    45,
    5545,
    JSON.stringify({
      carryOnPieces: 2,
      carryOnWeightKg: 10,
      checkedPieces: 2,
      checkedWeightKg: 32,
      summary: "2x 10kg cabin bags + 2x 32kg checked bags",
    }),
    JSON.stringify({
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 0,
      changeFeeUsd: 0,
      freeCancellationHours: 24,
      summary: "Flexible Business fare with complimentary changes",
    }),
    JSON.stringify(b1Slices),
    now,
    now
  );
  insertPassenger.run(
    "pax_demo_001",
    b1Id,
    "ADULT",
    "Alex",
    "Morgan",
    "1989-06-14",
    "MALE",
    "United States",
    encryptSensitive("584920174"),
    "0174",
    "United States",
    "2031-08-19",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "WINDOW",
    "5A",
    JSON.stringify(["Vegetarian meal (VGML)"]),
    "Window suite preferred"
  );
  insertBookingFlight.run(generateId("bf"), b1Id, "BA178", dPlus3, "trk_ba178_upcoming");
  insertBookingFlight.run(generateId("bf"), b1Id, "BA117", dPlus10, "trk_ba117_upcoming");

  // Booking 2: One-Way LOS -> LHR for Amara Okafor
  const b2Id = "bkg_demo_002";
  const b2Slices = [
    makeSlice(scheduleByNum.get("BA74")!, dPlus5, 0, "Outbound", "ECONOMY"),
  ];
  insertBooking.run(
    b2Id,
    "MRD-9M2X5R",
    "MRD-TKT-125-9382104",
    "mrd_verify_demo_9m2x5r_lagos_london",
    customer2Id,
    "TICKETED",
    simNote,
    "one-way",
    "ECONOMY",
    "amara.okafor@meridian-demo.example",
    "+234 809 555 0142",
    "Instant Digital Confirmation",
    780,
    148,
    25,
    953,
    JSON.stringify({
      carryOnPieces: 1,
      carryOnWeightKg: 8,
      checkedPieces: 2,
      checkedWeightKg: 23,
      summary: "1x 8kg cabin bag + 2x 23kg checked bags",
    }),
    JSON.stringify({
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 0,
      changeFeeUsd: 0,
      freeCancellationHours: 24,
      summary: "Flexible Economy itinerary",
    }),
    JSON.stringify(b2Slices),
    now,
    now
  );
  insertPassenger.run(
    "pax_demo_002",
    b2Id,
    "ADULT",
    "Amara",
    "Okafor",
    "1992-11-03",
    "FEMALE",
    "Nigeria",
    encryptSensitive("A09482716"),
    "2716",
    "Nigeria",
    "2030-05-11",
    "amara.okafor@meridian-demo.example",
    "+234 809 555 0142",
    "AISLE",
    "22C",
    JSON.stringify(["Halal meal (MOML)"]),
    null
  );
  insertBookingFlight.run(generateId("bf"), b2Id, "BA74", dPlus5, "trk_ba74_upcoming");

  // Booking 3: LHR -> DXB for Alex Morgan
  const b3Id = "bkg_demo_003";
  const b3Slices = [
    makeSlice(scheduleByNum.get("EK2")!, dPlus5, 0, "Outbound", "PREMIUM_ECONOMY"),
  ];
  insertBooking.run(
    b3Id,
    "MRD-4W8N3T",
    "MRD-TKT-176-4810293",
    "mrd_verify_demo_4w8n3t_london_dubai",
    customerId,
    "CONFIRMED",
    simNote,
    "one-way",
    "PREMIUM_ECONOMY",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "Instant Digital Confirmation",
    1120,
    195,
    30,
    1345,
    JSON.stringify({
      carryOnPieces: 1,
      carryOnWeightKg: 10,
      checkedPieces: 2,
      checkedWeightKg: 23,
      summary: "1x 10kg cabin bag + 2x 23kg checked bags",
    }),
    JSON.stringify({
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 0,
      changeFeeUsd: 0,
      freeCancellationHours: 24,
      summary: "Premium Economy reservation",
    }),
    JSON.stringify(b3Slices),
    now,
    now
  );
  insertPassenger.run(
    "pax_demo_003",
    b3Id,
    "ADULT",
    "Alex",
    "Morgan",
    "1989-06-14",
    "MALE",
    "United States",
    encryptSensitive("584920174"),
    "0174",
    "United States",
    "2031-08-19",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "WINDOW",
    "34K",
    JSON.stringify([]),
    null
  );
  insertBookingFlight.run(generateId("bf"), b3Id, "EK2", dPlus5, "trk_ek2_upcoming");

  // Booking 4: Past completed LHR -> HND booking for Alex Morgan
  const b4Id = "bkg_demo_004";
  const b4Slices = [
    makeSlice(scheduleByNum.get("NH212")!, dMinus18, 0, "Outbound", "ECONOMY"),
  ];
  const pastIso = `${dMinus18}T09:15:00.000Z`;
  insertBooking.run(
    b4Id,
    "MRD-2H6V8C",
    "MRD-TKT-205-2948102",
    generateSecureToken(18),
    customerId,
    "TICKETED",
    simNote,
    "one-way",
    "ECONOMY",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "Instant Digital Confirmation",
    890,
    172,
    25,
    1087,
    JSON.stringify({
      carryOnPieces: 1,
      carryOnWeightKg: 10,
      checkedPieces: 2,
      checkedWeightKg: 23,
      summary: "1x 10kg cabin bag + 2x 23kg checked bags",
    }),
    JSON.stringify({
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 0,
      changeFeeUsd: 0,
      freeCancellationHours: 24,
      summary: "Completed flight itinerary",
    }),
    JSON.stringify(b4Slices),
    pastIso,
    pastIso
  );
  insertPassenger.run(
    "pax_demo_004",
    b4Id,
    "ADULT",
    "Alex",
    "Morgan",
    "1989-06-14",
    "MALE",
    "United States",
    encryptSensitive("584920174"),
    "0174",
    "United States",
    "2031-08-19",
    "alex.morgan@meridian-demo.example",
    "+1 212 555 0194",
    "WINDOW",
    "27A",
    JSON.stringify([]),
    null
  );
  insertBookingFlight.run(generateId("bf"), b4Id, "NH212", dMinus18, "trk_nh212_past");
}
