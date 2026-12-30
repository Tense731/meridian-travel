export type TripType = "round-trip" | "one-way" | "multi-city";

export type CabinClass = "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";

export type PassengerType = "ADULT" | "CHILD" | "INFANT";

export type UserRole = "CUSTOMER" | "ADMIN";

export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "TICKETED"
  | "CANCELLED"
  | "REFUNDED";

export type DataSourceMode = "SIMULATION";

export type FlightOperationalStatus =
  | "SCHEDULED"
  | "BOARDING"
  | "DEPARTED"
  | "IN_FLIGHT"
  | "DELAYED"
  | "LANDED"
  | "ARRIVED"
  | "CANCELLED";

export interface Airport {
  iata: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  countryCode: string;
  timezone: string;
  lat: number;
  lon: number;
  terminals: string[];
  popular?: boolean;
}

export interface Airline {
  code: string;
  icao: string;
  name: string;
  country: string;
  alliance: "Star Alliance" | "oneworld" | "SkyTeam" | "Independent";
  primaryColor: string;
  accentColor: string;
  hub: string;
  featured?: boolean;
}

export interface SearchSegmentInput {
  origin: string;
  destination: string;
  departureDate: string;
}

export interface FlightSearchParams {
  tripType: TripType;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  segments?: SearchSegmentInput[];
  adults: number;
  children: number;
  infants: number;
  cabinClass: CabinClass;
  nonStop?: boolean;
  currency?: string;
}

export interface FlightLegSegment {
  segmentId: string;
  airlineCode: string;
  airlineName: string;
  operatingAirlineCode?: string;
  operatingAirlineName?: string;
  flightNumber: string;
  aircraft: string;
  origin: string;
  originName: string;
  originCity: string;
  originTerminal?: string;
  destination: string;
  destinationName: string;
  destinationCity: string;
  destinationTerminal?: string;
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  layoverMinutesAfter?: number;
  cabinClass: CabinClass;
  bookingClass?: string;
}

export interface FlightItinerarySlice {
  sliceIndex: number;
  label: string;
  origin: string;
  destination: string;
  departureAt: string;
  arrivalAt: string;
  totalDurationMinutes: number;
  stops: number;
  segments: FlightLegSegment[];
}

export interface BaggageAllowance {
  carryOnPieces: number;
  carryOnWeightKg: number;
  checkedPieces: number;
  checkedWeightKg: number;
  summary: string;
}

export interface FareConditions {
  refundable: boolean;
  changeable: boolean;
  cancellationFeeUsd: number;
  changeFeeUsd: number;
  freeCancellationHours: number;
  summary: string;
}

export interface FareBreakdown {
  currency: string;
  baseFareTotal: number;
  taxesAndFeesTotal: number;
  serviceFeeTotal: number;
  seatFeesTotal: number;
  grandTotal: number;
  perAdultBase: number;
  perChildBase: number;
  perInfantBase: number;
  adults: number;
  children: number;
  infants: number;
}

export interface FlightOffer {
  id: string;
  sourceMode: DataSourceMode;
  validatingAirlineCode: string;
  validatingAirlineName: string;
  fareBrand: string;
  cabinClass: CabinClass;
  seatsRemaining: number;
  slices: FlightItinerarySlice[];
  baggage: BaggageAllowance;
  conditions: FareConditions;
  pricing: FareBreakdown;
  pricedAt?: string;
}

export interface PassengerInput {
  passengerType: PassengerType;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: "MALE" | "FEMALE" | "NON_BINARY" | "UNDISCLOSED";
  nationality: string;
  passportNumber?: string;
  passportIssuingCountry?: string;
  passportExpiry?: string;
  email?: string;
  phone?: string;
  seatPreference?: "WINDOW" | "AISLE" | "EXTRA_LEGROOM" | "NONE";
  seatNumber?: string;
  specialAssistance?: string[];
  specialAssistanceNotes?: string;
}

export interface StoredPassenger {
  id: string;
  bookingId: string;
  passengerType: PassengerType;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  passportNumberMasked: string | null;
  passportIssuingCountry: string | null;
  passportExpiry: string | null;
  email: string | null;
  phone: string | null;
  seatPreference: string | null;
  seatNumber: string | null;
  specialAssistance: string[];
  specialAssistanceNotes: string | null;
}

export interface BookingRecord {
  id: string;
  bookingReference: string; // Unique Meridian ref e.g. MRD-7K4P9Q
  ticketNumber: string; // Unique simulated Meridian ticket number e.g. MRD-TKT-8472916403
  verificationToken: string; // Cryptographic token for QR /verify/[token]
  userId: string | null;
  status: BookingStatus;
  sourceMode: DataSourceMode;
  issuanceNote: string;
  tripType: TripType;
  cabinClass: CabinClass;
  contactEmail: string;
  contactPhone: string;
  bookingMethod: string;
  currency: string;
  baseFareTotal: number;
  taxesAndFeesTotal: number;
  serviceFeeTotal: number;
  grandTotal: number;
  baggage: BaggageAllowance;
  conditions: FareConditions;
  slices: FlightItinerarySlice[];
  passengers: StoredPassenger[];
  createdAt: string;
  updatedAt: string;
}

export interface FlightTrackingRecord {
  id: string;
  airlineCode: string;
  airlineName: string;
  flightNumber: string;
  flightDate: string;
  origin: string;
  originName: string;
  originCity: string;
  originLat: number;
  originLon: number;
  destination: string;
  destinationName: string;
  destinationCity: string;
  destinationLat: number;
  destinationLon: number;
  aircraft: string;
  status: FlightOperationalStatus;
  sourceMode: DataSourceMode;
  durationMinutes: number;
  scheduledDeparture: string;
  actualDeparture: string | null;
  scheduledArrival: string;
  estimatedArrival: string;
  actualArrival: string | null;
  delayMinutes: number;
  delayReason: string | null;
  departureTerminal: string | null;
  departureGate: string | null;
  arrivalTerminal: string | null;
  arrivalGate: string | null;
  baggageClaim: string | null;
  progressPercent: number; // 0.0 to 100.0
  simAutoAdvance: boolean;
  simSpeedMultiplier: number; // e.g. 60x demo speed, 1x real-time, 0 paused
  simLastTickAt: string;
  currentLat: number;
  currentLon: number;
  altitudeFeet: number;
  groundSpeedKnots: number;
  headingDegrees: number;
  distanceTotalKm: number;
  distanceRemainingKm: number;
  estimatedMinutesRemaining: number;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  preferredCurrency: string;
  preferredCabin: CabinClass;
  homeAirport: string | null;
  nationality: string | null;
  dateOfBirth: string | null;
  createdAt: string;
}

export interface TravelDocument {
  id: string;
  userId: string;
  label: string;
  documentType: "PASSPORT" | "NATIONAL_ID" | "VISA" | "KNOWN_TRAVELER";
  holderFirstName: string;
  holderLastName: string;
  documentNumberMasked: string;
  issuingCountry: string;
  nationality: string;
  dateOfBirth: string | null;
  gender: string | null;
  expiryDate: string;
  createdAt: string;
}

export interface CatalogFlightSchedule {
  id: string;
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
  economyPriceUsd: number;
  premiumEconomyPriceUsd: number;
  businessPriceUsd: number;
  firstPriceUsd: number;
  seatsAvailable: number;
  baggageCheckedPieces: number;
  baggageCheckedKg: number;
  refundable: boolean;
  active: boolean;
}

export interface SimulationSystemHealth {
  database: {
    engine: string;
    persistent: boolean;
    mode: string;
  };
  flightSimulation: {
    enabled: boolean;
    backendPersisted: boolean;
    capabilities: string[];
  };
  mapping: {
    provider: string;
    apiKeyRequired: boolean;
  };
  encryption: {
    customKeyConfigured: boolean;
    algorithm: string;
  };
}
