import { getAirline, getAirport } from "@/data/aviation";
import { listCatalogSchedules } from "@/lib/db/repositories";
import { addDaysToIsoDate, greatCircleDistanceKm } from "@/lib/format";
import type {
  BaggageAllowance,
  CabinClass,
  CatalogFlightSchedule,
  FareBreakdown,
  FareConditions,
  FlightItinerarySlice,
  FlightLegSegment,
  FlightOffer,
  FlightSearchParams,
} from "@/types";

function getPriceForCabin(s: CatalogFlightSchedule, cabin: CabinClass): number {
  switch (cabin) {
    case "FIRST":
      return s.firstPriceUsd;
    case "BUSINESS":
      return s.businessPriceUsd;
    case "PREMIUM_ECONOMY":
      return s.premiumEconomyPriceUsd;
    default:
      return s.economyPriceUsd;
  }
}

function buildBaggageForCabin(
  cabin: CabinClass,
  baseCheckedPieces: number,
  baseCheckedKg: number
): BaggageAllowance {
  if (cabin === "FIRST") {
    return {
      carryOnPieces: 2,
      carryOnWeightKg: 12,
      checkedPieces: 3,
      checkedWeightKg: 32,
      summary: "2x 12kg cabin + 3x 32kg checked bags",
    };
  }
  if (cabin === "BUSINESS") {
    return {
      carryOnPieces: 2,
      carryOnWeightKg: 10,
      checkedPieces: 2,
      checkedWeightKg: 32,
      summary: "2x 10kg cabin + 2x 32kg checked bags",
    };
  }
  if (cabin === "PREMIUM_ECONOMY") {
    return {
      carryOnPieces: 1,
      carryOnWeightKg: 10,
      checkedPieces: Math.max(2, baseCheckedPieces),
      checkedWeightKg: 23,
      summary: `1x 10kg cabin + ${Math.max(2, baseCheckedPieces)}x 23kg checked bags`,
    };
  }
  return {
    carryOnPieces: 1,
    carryOnWeightKg: 8,
    checkedPieces: baseCheckedPieces,
    checkedWeightKg: baseCheckedKg,
    summary: `1x 8kg cabin + ${baseCheckedPieces}x ${baseCheckedKg}kg checked ${
      baseCheckedPieces === 1 ? "bag" : "bags"
    }`,
  };
}

function buildConditions(cabin: CabinClass, refundable: boolean): FareConditions {
  if (cabin === "FIRST" || cabin === "BUSINESS") {
    return {
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 0,
      changeFeeUsd: 0,
      freeCancellationHours: 24,
      summary:
        "Fully flexible premium fare: complimentary cancellation and date modifications prior to departure.",
    };
  }
  if (refundable) {
    return {
      refundable: true,
      changeable: true,
      cancellationFeeUsd: 110,
      changeFeeUsd: 65,
      freeCancellationHours: 24,
      summary:
        "Free cancellation within 24 hours of booking. Flexible modifications permitted prior to departure.",
    };
  }
  return {
    refundable: false,
    changeable: true,
    cancellationFeeUsd: 0,
    changeFeeUsd: 95,
    freeCancellationHours: 24,
    summary:
      "Free cancellation within 24 hours of booking. Standard change conditions apply thereafter.",
  };
}

function buildFareBreakdown(
  adultBasePerSliceSum: number,
  adults: number,
  children: number,
  infants: number,
  cabin: CabinClass,
  currency = "USD"
): FareBreakdown {
  const perAdultBase = Math.round(adultBasePerSliceSum);
  const perChildBase = Math.round(adultBasePerSliceSum * 0.75);
  const perInfantBase = Math.round(adultBasePerSliceSum * 0.15);

  const baseFareTotal =
    perAdultBase * adults + perChildBase * children + perInfantBase * infants;
  const taxRate = cabin === "BUSINESS" || cabin === "FIRST" ? 0.15 : 0.18;
  const taxesAndFeesTotal = Math.round(baseFareTotal * taxRate);
  const serviceFeePerPax = cabin === "FIRST" || cabin === "BUSINESS" ? 35 : 22;
  const serviceFeeTotal = serviceFeePerPax * (adults + children);
  const grandTotal = baseFareTotal + taxesAndFeesTotal + serviceFeeTotal;

  return {
    currency,
    baseFareTotal,
    taxesAndFeesTotal,
    serviceFeeTotal,
    seatFeesTotal: 0,
    grandTotal,
    perAdultBase,
    perChildBase,
    perInfantBase,
    adults,
    children,
    infants,
  };
}

function scheduleToSegment(
  s: CatalogFlightSchedule,
  date: string,
  cabin: CabinClass
): FlightLegSegment {
  const airline = getAirline(s.airlineCode);
  const orig = getAirport(s.origin);
  const dest = getAirport(s.destination);
  const arrDate = addDaysToIsoDate(date, s.arrivalDayOffset);
  return {
    segmentId: `${s.flightNumber}-${date}`,
    airlineCode: s.airlineCode,
    airlineName: airline?.name ?? s.airlineCode,
    flightNumber: s.flightNumber,
    aircraft: s.aircraft,
    origin: s.origin,
    originName: orig?.name ?? s.origin,
    originCity: orig?.city ?? s.origin,
    originTerminal: s.originTerminal,
    destination: s.destination,
    destinationName: dest?.name ?? s.destination,
    destinationCity: dest?.city ?? s.destination,
    destinationTerminal: s.destinationTerminal,
    departureAt: `${date}T${s.departureTime}:00`,
    arrivalAt: `${arrDate}T${s.arrivalTime}:00`,
    durationMinutes: s.durationMinutes,
    cabinClass: cabin,
    bookingClass:
      cabin === "FIRST"
        ? "F"
        : cabin === "BUSINESS"
          ? "J"
          : cabin === "PREMIUM_ECONOMY"
            ? "W"
            : "Y",
  };
}

interface CandidateSlice {
  slice: FlightItinerarySlice;
  adultBaseUsd: number;
  airlineCode: string;
  checkedPieces: number;
  checkedKg: number;
  refundable: boolean;
  seats: number;
}

function findSlicesForLeg(
  schedules: CatalogFlightSchedule[],
  origin: string,
  destination: string,
  date: string,
  sliceIndex: number,
  label: string,
  cabin: CabinClass,
  nonStopOnly: boolean
): CandidateSlice[] {
  const orig = origin.toUpperCase();
  const dest = destination.toUpperCase();
  const results: CandidateSlice[] = [];

  // 1. Direct simulated catalog schedules
  const directs = schedules.filter(
    (s) => s.origin === orig && s.destination === dest
  );
  for (const s of directs) {
    const seg = scheduleToSegment(s, date, cabin);
    results.push({
      slice: {
        sliceIndex,
        label,
        origin: orig,
        destination: dest,
        departureAt: seg.departureAt,
        arrivalAt: seg.arrivalAt,
        totalDurationMinutes: s.durationMinutes,
        stops: 0,
        segments: [seg],
      },
      adultBaseUsd: getPriceForCabin(s, cabin),
      airlineCode: s.airlineCode,
      checkedPieces: s.baggageCheckedPieces,
      checkedKg: s.baggageCheckedKg,
      refundable: s.refundable,
      seats: s.seatsAvailable,
    });
  }

  // 2. 1-stop connecting simulated flights via major hubs
  if (!nonStopOnly) {
    const firstLegs = schedules.filter(
      (s) => s.origin === orig && s.destination !== dest
    );
    const secondLegs = schedules.filter(
      (s) => s.destination === dest && s.origin !== orig
    );

    const seenPairs = new Set<string>();
    for (const leg1 of firstLegs) {
      for (const leg2 of secondLegs) {
        if (leg1.destination !== leg2.origin) continue;
        const pairKey = `${leg1.flightNumber}-${leg2.flightNumber}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const seg1 = scheduleToSegment(leg1, date, cabin);
        const leg1ArrMin =
          parseInt(leg1.arrivalTime.slice(0, 2), 10) * 60 +
          parseInt(leg1.arrivalTime.slice(3, 5), 10);
        const leg2DepMin =
          parseInt(leg2.departureTime.slice(0, 2), 10) * 60 +
          parseInt(leg2.departureTime.slice(3, 5), 10);

        let leg2DateOffset = leg1.arrivalDayOffset;
        let layoverMinutes = leg2DepMin - leg1ArrMin;
        if (layoverMinutes < 85) {
          layoverMinutes += 1440;
          leg2DateOffset += 1;
        }
        if (layoverMinutes > 540) continue;

        const leg2Date = addDaysToIsoDate(date, leg2DateOffset);
        const seg2 = scheduleToSegment(leg2, leg2Date, cabin);
        seg1.layoverMinutesAfter = layoverMinutes;

        const combinedPrice = Math.round(
          (getPriceForCabin(leg1, cabin) + getPriceForCabin(leg2, cabin)) * 0.86
        );

        results.push({
          slice: {
            sliceIndex,
            label,
            origin: orig,
            destination: dest,
            departureAt: seg1.departureAt,
            arrivalAt: seg2.arrivalAt,
            totalDurationMinutes:
              leg1.durationMinutes + layoverMinutes + leg2.durationMinutes,
            stops: 1,
            segments: [seg1, seg2],
          },
          adultBaseUsd: combinedPrice,
          airlineCode: leg1.airlineCode,
          checkedPieces: Math.max(
            leg1.baggageCheckedPieces,
            leg2.baggageCheckedPieces
          ),
          checkedKg: Math.max(leg1.baggageCheckedKg, leg2.baggageCheckedKg),
          refundable: leg1.refundable && leg2.refundable,
          seats: Math.min(leg1.seatsAvailable, leg2.seatsAvailable),
        });
      }
    }
  }

  // 3. Dynamic simulated schedule generator for any valid international airport pair
  if (results.length === 0 && orig !== dest) {
    const a1 = getAirport(orig);
    const a2 = getAirport(dest);
    if (a1 && a2) {
      const km = Math.max(500, greatCircleDistanceKm(a1.lat, a1.lon, a2.lat, a2.lon));
      const estDuration = Math.round((km / 830) * 60 + 45);
      const baseEcon = Math.round(Math.max(220, km * 0.115));
      const cabinMult =
        cabin === "FIRST"
          ? 7.2
          : cabin === "BUSINESS"
            ? 3.8
            : cabin === "PREMIUM_ECONOMY"
              ? 1.85
              : 1;
      const simCarriers = [
        { code: "BA", dep: "09:20", flightNo: `BA${200 + (km % 699)}`, aircraft: "Boeing 787-9 Dreamliner", refundable: true },
        { code: "LH", dep: "14:45", flightNo: `LH${410 + (km % 480)}`, aircraft: "Airbus A350-900", refundable: false },
        { code: "EK", dep: "21:10", flightNo: `EK${110 + (km % 780)}`, aircraft: "Boeing 777-300ER", refundable: true },
      ];

      simCarriers.forEach((c, i) => {
        const depH = parseInt(c.dep.slice(0, 2), 10);
        const depM = parseInt(c.dep.slice(3, 5), 10);
        const totalArrMins = depH * 60 + depM + estDuration;
        const arrDayOffset = Math.floor(totalArrMins / 1440);
        const arrH = String(Math.floor((totalArrMins % 1440) / 60)).padStart(2, "0");
        const arrM = String(totalArrMins % 60).padStart(2, "0");
        const arrDate = addDaysToIsoDate(date, arrDayOffset);
        const airline = getAirline(c.code);

        const seg: FlightLegSegment = {
          segmentId: `${c.flightNo}-${date}`,
          airlineCode: c.code,
          airlineName: airline?.name ?? c.code,
          flightNumber: c.flightNo,
          aircraft: c.aircraft,
          origin: orig,
          originName: a1.name,
          originCity: a1.city,
          originTerminal: a1.terminals[0] ?? "T1",
          destination: dest,
          destinationName: a2.name,
          destinationCity: a2.city,
          destinationTerminal: a2.terminals[0] ?? "T1",
          departureAt: `${date}T${c.dep}:00`,
          arrivalAt: `${arrDate}T${arrH}:${arrM}:00`,
          durationMinutes: estDuration + i * 15,
          cabinClass: cabin,
          bookingClass: cabin === "BUSINESS" ? "J" : "Y",
        };

        results.push({
          slice: {
            sliceIndex,
            label,
            origin: orig,
            destination: dest,
            departureAt: seg.departureAt,
            arrivalAt: seg.arrivalAt,
            totalDurationMinutes: seg.durationMinutes,
            stops: 0,
            segments: [seg],
          },
          adultBaseUsd: Math.round(baseEcon * cabinMult * (1 + i * 0.06)),
          airlineCode: c.code,
          checkedPieces: km > 4500 ? 2 : 1,
          checkedKg: 23,
          refundable: c.refundable,
          seats: 9 - i * 2,
        });
      });
    }
  }

  return results.sort((a, b) => a.adultBaseUsd - b.adultBaseUsd).slice(0, 12);
}

export function searchSimulatedFlights(params: FlightSearchParams): {
  offers: FlightOffer[];
  sourceMode: "SIMULATION";
  notice: string;
} {
  const schedules = listCatalogSchedules(true);
  const nonStopOnly = Boolean(params.nonStop);
  const currency = params.currency || "USD";
  const offers: FlightOffer[] = [];

  if (params.tripType === "one-way") {
    const outbound = findSlicesForLeg(
      schedules,
      params.origin,
      params.destination,
      params.departureDate,
      0,
      "Outbound",
      params.cabinClass,
      nonStopOnly
    );

    outbound.forEach((cand, idx) => {
      const airline = getAirline(cand.airlineCode);
      const pricing = buildFareBreakdown(
        cand.adultBaseUsd,
        params.adults,
        params.children,
        params.infants,
        params.cabinClass,
        currency
      );
      offers.push({
        id: `sim_ow_${cand.slice.segments.map((s) => s.flightNumber).join("_")}_${params.departureDate}_${params.cabinClass}_${idx}`,
        sourceMode: "SIMULATION",
        validatingAirlineCode: cand.airlineCode,
        validatingAirlineName: airline?.name ?? cand.airlineCode,
        fareBrand: cand.refundable
          ? `${params.cabinClass === "ECONOMY" ? "Economy Flex" : params.cabinClass.replace("_", " ") + " Flex"}`
          : `${params.cabinClass === "ECONOMY" ? "Economy Standard" : params.cabinClass.replace("_", " ") + " Classic"}`,
        cabinClass: params.cabinClass,
        seatsRemaining: cand.seats,
        slices: [cand.slice],
        baggage: buildBaggageForCabin(
          params.cabinClass,
          cand.checkedPieces,
          cand.checkedKg
        ),
        conditions: buildConditions(params.cabinClass, cand.refundable),
        pricing,
      });
    });
  } else if (params.tripType === "round-trip") {
    const outbound = findSlicesForLeg(
      schedules,
      params.origin,
      params.destination,
      params.departureDate,
      0,
      "Outbound",
      params.cabinClass,
      nonStopOnly
    );
    const returnDate =
      params.returnDate || addDaysToIsoDate(params.departureDate, 7);
    const inbound = findSlicesForLeg(
      schedules,
      params.destination,
      params.origin,
      returnDate,
      1,
      "Return",
      params.cabinClass,
      nonStopOnly
    );

    let counter = 0;
    for (const out of outbound.slice(0, 6)) {
      const preferredReturns = [
        ...inbound.filter((r) => r.airlineCode === out.airlineCode),
        ...inbound.filter((r) => r.airlineCode !== out.airlineCode),
      ].slice(0, 2);

      for (const ret of preferredReturns) {
        const airline = getAirline(out.airlineCode);
        const roundTripAdultBase = Math.round(
          (out.adultBaseUsd + ret.adultBaseUsd) * 0.94
        );
        const pricing = buildFareBreakdown(
          roundTripAdultBase,
          params.adults,
          params.children,
          params.infants,
          params.cabinClass,
          currency
        );
        offers.push({
          id: `sim_rt_${out.slice.segments[0].flightNumber}_${ret.slice.segments[0].flightNumber}_${params.departureDate}_${returnDate}_${counter++}`,
          sourceMode: "SIMULATION",
          validatingAirlineCode: out.airlineCode,
          validatingAirlineName: airline?.name ?? out.airlineCode,
          fareBrand:
            out.refundable && ret.refundable
              ? `${params.cabinClass === "ECONOMY" ? "Economy Flex" : params.cabinClass.replace("_", " ") + " Flex"}`
              : `${params.cabinClass === "ECONOMY" ? "Economy Value" : params.cabinClass.replace("_", " ") + " Classic"}`,
          cabinClass: params.cabinClass,
          seatsRemaining: Math.min(out.seats, ret.seats),
          slices: [out.slice, ret.slice],
          baggage: buildBaggageForCabin(
            params.cabinClass,
            Math.max(out.checkedPieces, ret.checkedPieces),
            Math.max(out.checkedKg, ret.checkedKg)
          ),
          conditions: buildConditions(
            params.cabinClass,
            out.refundable && ret.refundable
          ),
          pricing,
        });
      }
    }
  } else if (params.tripType === "multi-city" && params.segments?.length) {
    const perLegCandidates = params.segments.map((seg, idx) =>
      findSlicesForLeg(
        schedules,
        seg.origin,
        seg.destination,
        seg.departureDate,
        idx,
        `Flight ${idx + 1}`,
        params.cabinClass,
        nonStopOnly
      )
    );

    const maxVariants = Math.min(
      6,
      Math.max(1, ...perLegCandidates.map((c) => c.length))
    );

    for (let v = 0; v < maxVariants; v++) {
      const chosen = perLegCandidates
        .map((cands) => cands[v % Math.max(1, cands.length)])
        .filter(Boolean);
      if (chosen.length !== params.segments.length) continue;

      const primary = chosen[0];
      const airline = getAirline(primary.airlineCode);
      const sumAdultBase = Math.round(
        chosen.reduce((acc, c) => acc + c.adultBaseUsd, 0) * 0.96
      );
      const pricing = buildFareBreakdown(
        sumAdultBase,
        params.adults,
        params.children,
        params.infants,
        params.cabinClass,
        currency
      );

      offers.push({
        id: `sim_mc_${chosen.map((c) => c.slice.segments[0].flightNumber).join("_")}_${v}`,
        sourceMode: "SIMULATION",
        validatingAirlineCode: primary.airlineCode,
        validatingAirlineName: airline?.name ?? primary.airlineCode,
        fareBrand: "Multi-City Custom Itinerary",
        cabinClass: params.cabinClass,
        seatsRemaining: Math.min(...chosen.map((c) => c.seats)),
        slices: chosen.map((c) => c.slice),
        baggage: buildBaggageForCabin(
          params.cabinClass,
          Math.max(...chosen.map((c) => c.checkedPieces)),
          23
        ),
        conditions: buildConditions(
          params.cabinClass,
          chosen.every((c) => c.refundable)
        ),
        pricing,
      });
    }
  }

  return {
    offers,
    sourceMode: "SIMULATION",
    notice: "Meridian Travel international flight schedules and fares.",
  };
}

export function verifySimulatedOfferPrice(offer: FlightOffer): {
  verifiedOffer: FlightOffer;
  sourceMode: "SIMULATION";
  priceChanged: boolean;
  notice: string;
} {
  return {
    verifiedOffer: {
      ...offer,
      sourceMode: "SIMULATION",
      pricedAt: new Date().toISOString(),
    },
    sourceMode: "SIMULATION",
    priceChanged: false,
    notice: "Fare confirmed for booking.",
  };
}
