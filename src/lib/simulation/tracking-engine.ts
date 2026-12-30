import { getAirline, getAirport } from "@/data/aviation";
import { getDb } from "@/lib/db";
import {
  addMinutesToIso,
  greatCircleBearingDegrees,
  greatCircleDistanceKm,
  interpolateGreatCircle,
} from "@/lib/format";
import type { FlightOperationalStatus, FlightTrackingRecord } from "@/types";

export interface RawTrackingRow {
  id: string;
  airline_code: string;
  flight_number: string;
  flight_date: string;
  origin: string;
  destination: string;
  aircraft: string;
  status: FlightOperationalStatus;
  source_mode: "SIMULATION";
  duration_minutes: number;
  scheduled_departure: string;
  actual_departure: string | null;
  scheduled_arrival: string;
  estimated_arrival: string;
  actual_arrival: string | null;
  delay_minutes: number;
  delay_reason: string | null;
  departure_terminal: string | null;
  departure_gate: string | null;
  arrival_terminal: string | null;
  arrival_gate: string | null;
  baggage_claim: string | null;
  progress_percent: number;
  progress_exact: number;
  sim_auto_advance: number;
  sim_speed_multiplier: number;
  sim_last_tick_at: string;
  sim_phase_elapsed_sec: number;
  current_lat: number | null;
  current_lon: number | null;
  altitude_feet: number | null;
  ground_speed_knots: number | null;
  heading_degrees: number | null;
  updated_at: string;
}

/** Realistic simulated cruise altitude based on aircraft & flight distance */
function getCruiseAltitudeFeet(aircraft: string, distanceKm: number): number {
  if (aircraft.includes("A350") || aircraft.includes("787")) return 41000;
  if (aircraft.includes("A380") || aircraft.includes("747")) return 39000;
  if (aircraft.includes("777")) return 38000;
  if (distanceKm < 1500) return 34000;
  return 37000;
}

/** Computes consistent, realistic simulated telemetry for any flight state & progress */
export function computeSimulatedTelemetry(params: {
  origin: string;
  destination: string;
  aircraft: string;
  status: FlightOperationalStatus;
  progressExact: number;
  durationMinutes: number;
  delayMinutes: number;
  scheduledDeparture: string;
  scheduledArrival: string;
  actualDeparture: string | null;
}) {
  const orig = getAirport(params.origin);
  const dest = getAirport(params.destination);
  const origLat = orig?.lat ?? 40.6413;
  const origLon = orig?.lon ?? -73.7781;
  const destLat = dest?.lat ?? 51.47;
  const destLon = dest?.lon ?? -0.4543;

  const progress = Math.max(0, Math.min(100, params.progressExact));
  const fraction = progress / 100;
  const distanceTotalKm = Math.max(
    120,
    greatCircleDistanceKm(origLat, origLon, destLat, destLon)
  );
  const distanceRemainingKm = Math.max(
    0,
    Math.round(distanceTotalKm * (1 - fraction))
  );

  const pos = interpolateGreatCircle(origLat, origLon, destLat, destLon, fraction);
  const lookAheadFrac = Math.min(1, fraction + 0.015);
  const lookAhead =
    fraction >= 0.985
      ? { lat: destLat, lon: destLon }
      : interpolateGreatCircle(origLat, origLon, destLat, destLon, lookAheadFrac);

  const headingDegrees = greatCircleBearingDegrees(
    pos.lat,
    pos.lon,
    lookAhead.lat,
    lookAhead.lon
  );

  const cruiseAlt = getCruiseAltitudeFeet(params.aircraft, distanceTotalKm);
  let altitudeFeet = 0;
  let groundSpeedKnots = 0;

  if (
    params.status === "SCHEDULED" ||
    params.status === "BOARDING" ||
    params.status === "DELAYED" ||
    params.status === "ARRIVED" ||
    params.status === "CANCELLED"
  ) {
    if (params.status === "DELAYED" && progress > 1 && progress < 96) {
      // Airborne holding / en-route delay
      altitudeFeet = Math.round(cruiseAlt * 0.85);
      groundSpeedKnots = 430;
    } else {
      altitudeFeet = 0;
      groundSpeedKnots = 0;
    }
  } else if (params.status === "LANDED") {
    altitudeFeet = 0;
    groundSpeedKnots = 18; // Taxiing to arrival gate
  } else if (params.status === "DEPARTED" || progress < 8) {
    // Smooth climb profile from 1,200 ft -> cruise
    const climbFrac = Math.min(1, Math.max(0.05, progress / 8));
    const smooth = Math.sin((climbFrac * Math.PI) / 2);
    altitudeFeet = Math.round(1200 + smooth * (cruiseAlt - 1200));
    groundSpeedKnots = Math.round(235 + smooth * 245);
  } else if (progress >= 86) {
    // Smooth descent profile from cruise -> 1,500 ft approaching runway
    const descFrac = Math.min(1, Math.max(0, (progress - 86) / 10));
    const smooth = Math.cos((descFrac * Math.PI) / 2);
    altitudeFeet = Math.max(800, Math.round(smooth * cruiseAlt));
    groundSpeedKnots = Math.max(165, Math.round(165 + smooth * 320));
  } else {
    // Cruise phase with subtle realistic step-climb wave
    const stepWave = Math.round(Math.sin(fraction * Math.PI * 3) * 400);
    altitudeFeet = cruiseAlt + stepWave;
    groundSpeedKnots = Math.round(482 + Math.cos(fraction * Math.PI * 4) * 24);
  }

  const durationMin = Math.max(45, params.durationMinutes || 420);
  const estimatedMinutesRemaining =
    params.status === "ARRIVED" || params.status === "CANCELLED"
      ? 0
      : Math.max(0, Math.round(durationMin * (1 - fraction)));

  // Calculate estimated arrival from scheduled departure + duration + delay
  const baseDeparture = params.actualDeparture || params.scheduledDeparture;
  const totalExpectedMinutes = durationMin + Math.max(0, params.delayMinutes);
  const computedEta =
    params.status === "CANCELLED"
      ? params.scheduledArrival
      : addMinutesToIso(baseDeparture, totalExpectedMinutes);

  return {
    currentLat: Number(pos.lat.toFixed(4)),
    currentLon: Number(pos.lon.toFixed(4)),
    altitudeFeet,
    groundSpeedKnots,
    headingDegrees,
    distanceTotalKm,
    distanceRemainingKm,
    estimatedMinutesRemaining,
    estimatedArrival: computedEta,
  };
}

/**
 * Advances a single flight tracking record based on elapsed wall-clock time
 * and persists the updated state into SQLite so every user sees identical,
 * refresh-persistent simulated progress.
 */
export function advanceAndPersistTrackingRow(row: RawTrackingRow): RawTrackingRow {
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();

  const lastMs = Date.parse(row.sim_last_tick_at || row.updated_at || nowIso);
  const rawDeltaSec = Number.isNaN(lastMs)
    ? 0
    : Math.max(0, (nowDate.getTime() - lastMs) / 1000);

  // If paused, arrived, cancelled, or zero speed, just make sure coordinates/telemetry are populated
  const shouldAdvance =
    row.sim_auto_advance === 1 &&
    row.sim_speed_multiplier > 0 &&
    row.status !== "ARRIVED" &&
    row.status !== "CANCELLED" &&
    rawDeltaSec >= 0.4;

  let status: FlightOperationalStatus = row.status;
  let progressExact = Number(row.progress_exact ?? row.progress_percent ?? 0);
  let phaseSec = Number(row.sim_phase_elapsed_sec ?? 0);
  let actualDeparture = row.actual_departure;
  let actualArrival = row.actual_arrival;
  let delayMinutes = row.delay_minutes;
  let delayReason = row.delay_reason;

  const durationSec = Math.max(45, row.duration_minutes || 420) * 60;
  // Cap single catch-up delta so waking from sleep progresses smoothly without jarring jumps
  const effectiveDeltaSec = Math.min(rawDeltaSec, 180);

  if (shouldAdvance) {
    // Ground phase transitions run at comfortable demo cadence scaled gently by speed
    const speedFactor = Math.max(0.25, row.sim_speed_multiplier / 60);

    if (status === "SCHEDULED") {
      phaseSec += effectiveDeltaSec * speedFactor;
      if (phaseSec >= 18) {
        status = "BOARDING";
        phaseSec = 0;
      }
    } else if (status === "DELAYED") {
      phaseSec += effectiveDeltaSec * speedFactor;
      // After simulated delay hold window, proceed to boarding/departure while keeping delayMinutes recorded
      if (phaseSec >= 28 && progressExact < 1) {
        status = "BOARDING";
        phaseSec = 0;
      } else if (progressExact >= 1 && progressExact < 96) {
        // En-route delay still moves forward at slightly reduced speed
        const deltaPct =
          ((effectiveDeltaSec * row.sim_speed_multiplier * 0.75) / durationSec) *
          100;
        progressExact = Math.min(96, progressExact + deltaPct);
        if (progressExact >= 96) {
          status = "LANDED";
          phaseSec = 0;
        }
      }
    } else if (status === "BOARDING") {
      phaseSec += effectiveDeltaSec * speedFactor;
      if (phaseSec >= 15) {
        status = "DEPARTED";
        progressExact = Math.max(progressExact, 1.0);
        phaseSec = 0;
        if (!actualDeparture) {
          actualDeparture = addMinutesToIso(
            row.scheduled_departure,
            Math.max(0, delayMinutes)
          );
        }
      }
    } else if (status === "DEPARTED" || status === "IN_FLIGHT") {
      if (!actualDeparture) {
        actualDeparture = addMinutesToIso(
          row.scheduled_departure,
          Math.max(0, delayMinutes)
        );
      }
      const deltaPct =
        ((effectiveDeltaSec * row.sim_speed_multiplier) / durationSec) * 100;
      progressExact = Math.min(96.5, progressExact + deltaPct);

      if (progressExact >= 96) {
        status = "LANDED";
        phaseSec = 0;
      } else if (progressExact >= 8) {
        status = "IN_FLIGHT";
      } else {
        status = "DEPARTED";
      }
    } else if (status === "LANDED") {
      phaseSec += effectiveDeltaSec * speedFactor;
      progressExact = Math.min(99.5, Math.max(96, progressExact + effectiveDeltaSec * 0.25));
      if (phaseSec >= 14) {
        status = "ARRIVED";
        progressExact = 100;
        phaseSec = 0;
        if (!actualArrival) {
          actualArrival = addMinutesToIso(
            actualDeparture || row.scheduled_departure,
            Math.max(45, row.duration_minutes || 420) + Math.max(0, delayMinutes)
          );
        }
      }
    }
  }

  const telemetry = computeSimulatedTelemetry({
    origin: row.origin,
    destination: row.destination,
    aircraft: row.aircraft,
    status,
    progressExact,
    durationMinutes: row.duration_minutes,
    delayMinutes,
    scheduledDeparture: row.scheduled_departure,
    scheduledArrival: row.scheduled_arrival,
    actualDeparture,
  });

  const roundedPct = Math.round(progressExact);
  const needsWrite =
    shouldAdvance ||
    row.current_lat === null ||
    row.current_lon === null ||
    row.heading_degrees === null;

  if (needsWrite) {
    const db = getDb();
    db.prepare(
      `
      UPDATE flight_tracking_records
      SET status = ?,
          progress_exact = ?,
          progress_percent = ?,
          sim_phase_elapsed_sec = ?,
          sim_last_tick_at = ?,
          actual_departure = ?,
          estimated_arrival = ?,
          actual_arrival = ?,
          delay_minutes = ?,
          delay_reason = ?,
          current_lat = ?,
          current_lon = ?,
          altitude_feet = ?,
          ground_speed_knots = ?,
          heading_degrees = ?,
          updated_at = ?
      WHERE id = ?
    `
    ).run(
      status,
      Number(progressExact.toFixed(3)),
      roundedPct,
      Number(phaseSec.toFixed(2)),
      nowIso,
      actualDeparture,
      telemetry.estimatedArrival,
      actualArrival,
      delayMinutes,
      delayReason,
      telemetry.currentLat,
      telemetry.currentLon,
      telemetry.altitudeFeet,
      telemetry.groundSpeedKnots,
      telemetry.headingDegrees,
      nowIso,
      row.id
    );
  }

  return {
    ...row,
    status,
    progress_exact: Number(progressExact.toFixed(3)),
    progress_percent: roundedPct,
    sim_phase_elapsed_sec: Number(phaseSec.toFixed(2)),
    sim_last_tick_at: nowIso,
    actual_departure: actualDeparture,
    estimated_arrival: telemetry.estimatedArrival,
    actual_arrival: actualArrival,
    current_lat: telemetry.currentLat,
    current_lon: telemetry.currentLon,
    altitude_feet: telemetry.altitudeFeet,
    ground_speed_knots: telemetry.groundSpeedKnots,
    heading_degrees: telemetry.headingDegrees,
    updated_at: nowIso,
  };
}

export function hydrateTrackingRecord(rawRow: RawTrackingRow): FlightTrackingRecord {
  const row = advanceAndPersistTrackingRow(rawRow);
  const airline = getAirline(row.airline_code);
  const orig = getAirport(row.origin);
  const dest = getAirport(row.destination);

  const telemetry = computeSimulatedTelemetry({
    origin: row.origin,
    destination: row.destination,
    aircraft: row.aircraft,
    status: row.status,
    progressExact: row.progress_exact,
    durationMinutes: row.duration_minutes,
    delayMinutes: row.delay_minutes,
    scheduledDeparture: row.scheduled_departure,
    scheduledArrival: row.scheduled_arrival,
    actualDeparture: row.actual_departure,
  });

  return {
    id: row.id,
    airlineCode: row.airline_code,
    airlineName: airline?.name ?? row.airline_code,
    flightNumber: row.flight_number,
    flightDate: row.flight_date,
    origin: row.origin,
    originName: orig?.name ?? row.origin,
    originCity: orig?.city ?? row.origin,
    originLat: orig?.lat ?? 0,
    originLon: orig?.lon ?? 0,
    destination: row.destination,
    destinationName: dest?.name ?? row.destination,
    destinationCity: dest?.city ?? row.destination,
    destinationLat: dest?.lat ?? 0,
    destinationLon: dest?.lon ?? 0,
    aircraft: row.aircraft,
    status: row.status,
    sourceMode: "SIMULATION",
    durationMinutes: row.duration_minutes || 420,
    scheduledDeparture: row.scheduled_departure,
    actualDeparture: row.actual_departure,
    scheduledArrival: row.scheduled_arrival,
    estimatedArrival: row.estimated_arrival || telemetry.estimatedArrival,
    actualArrival: row.actual_arrival,
    delayMinutes: row.delay_minutes,
    delayReason: row.delay_reason,
    departureTerminal: row.departure_terminal,
    departureGate: row.departure_gate,
    arrivalTerminal: row.arrival_terminal,
    arrivalGate: row.arrival_gate,
    baggageClaim: row.baggage_claim,
    progressPercent: Number(row.progress_exact.toFixed(1)),
    simAutoAdvance: row.sim_auto_advance === 1,
    simSpeedMultiplier: row.sim_speed_multiplier,
    simLastTickAt: row.sim_last_tick_at,
    currentLat: row.current_lat ?? telemetry.currentLat,
    currentLon: row.current_lon ?? telemetry.currentLon,
    altitudeFeet: row.altitude_feet ?? telemetry.altitudeFeet,
    groundSpeedKnots: row.ground_speed_knots ?? telemetry.groundSpeedKnots,
    headingDegrees: row.heading_degrees ?? telemetry.headingDegrees,
    distanceTotalKm: telemetry.distanceTotalKm,
    distanceRemainingKm: telemetry.distanceRemainingKm,
    estimatedMinutesRemaining: telemetry.estimatedMinutesRemaining,
    updatedAt: row.updated_at,
  };
}
