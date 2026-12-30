"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowUpDown,
  Calendar,
  ChevronDown,
  Minus,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { AirportSelect } from "@/components/AirportSelect";
import { useApp } from "@/context/AppContext";
import {
  addDaysToIsoDate,
  formatCabinLabel,
  getTodayIsoDate,
} from "@/lib/format";
import type { CabinClass, SearchSegmentInput, TripType } from "@/types";

interface FlightSearchFormProps {
  initialValues?: {
    tripType?: TripType;
    origin?: string;
    destination?: string;
    departureDate?: string;
    returnDate?: string;
    segments?: SearchSegmentInput[];
    adults?: number;
    children?: number;
    infants?: number;
    cabinClass?: CabinClass;
    nonStop?: boolean;
  };
  compact?: boolean;
  onSubmitted?: () => void;
}

export function FlightSearchForm({
  initialValues,
  compact = false,
  onSubmitted,
}: FlightSearchFormProps) {
  const router = useRouter();
  const { currency } = useApp();

  const defaultDep = addDaysToIsoDate(getTodayIsoDate(), 7);
  const defaultRet = addDaysToIsoDate(getTodayIsoDate(), 14);

  const [tripType, setTripType] = useState<TripType>(
    initialValues?.tripType ?? "round-trip"
  );
  const [noReturn, setNoReturn] = useState<boolean>(
    initialValues?.tripType === "one-way"
  );
  const [origin, setOrigin] = useState(initialValues?.origin ?? "JFK");
  const [destination, setDestination] = useState(
    initialValues?.destination ?? "LHR"
  );
  const [departureDate, setDepartureDate] = useState(
    initialValues?.departureDate ?? defaultDep
  );
  const [returnDate, setReturnDate] = useState(
    initialValues?.returnDate ?? defaultRet
  );
  const [segments, setSegments] = useState<SearchSegmentInput[]>(
    initialValues?.segments?.length
      ? initialValues.segments
      : [
          { origin: "JFK", destination: "LHR", departureDate: defaultDep },
          {
            origin: "LHR",
            destination: "DXB",
            departureDate: addDaysToIsoDate(defaultDep, 5),
          },
        ]
  );

  const [adults, setAdults] = useState(initialValues?.adults ?? 1);
  const [childrenCount, setChildrenCount] = useState(
    initialValues?.children ?? 0
  );
  const [infants, setInfants] = useState(initialValues?.infants ?? 0);
  const [cabinClass, setCabinClass] = useState<CabinClass>(
    initialValues?.cabinClass ?? "ECONOMY"
  );
  const [nonStop, setNonStop] = useState(initialValues?.nonStop ?? false);
  const [travelersOpen, setTravelersOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setTravelersOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const totalTravelers = adults + childrenCount + infants;

  const swapAirports = () => {
    setOrigin(destination);
    setDestination(origin);
  };

  const handleTripTypeTab = (next: TripType) => {
    setTripType(next);
    if (next === "one-way") {
      setNoReturn(true);
    } else if (next === "round-trip") {
      setNoReturn(false);
      if (!returnDate) {
        setReturnDate(addDaysToIsoDate(departureDate || defaultDep, 7));
      }
    }
  };

  const handleSetNoReturn = () => {
    setNoReturn(true);
    setTripType("one-way");
  };

  const handleEnableReturn = () => {
    setNoReturn(false);
    setTripType("round-trip");
    if (!returnDate || returnDate < departureDate) {
      setReturnDate(addDaysToIsoDate(departureDate || defaultDep, 7));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (infants > adults) {
      setError("Each infant must be accompanied by an adult traveler.");
      return;
    }

    const effectiveTripType: TripType =
      tripType === "multi-city"
        ? "multi-city"
        : noReturn || tripType === "one-way"
          ? "one-way"
          : "round-trip";

    const qs = new URLSearchParams();
    qs.set("tripType", effectiveTripType);
    qs.set("adults", String(adults));
    qs.set("children", String(childrenCount));
    qs.set("infants", String(infants));
    qs.set("cabinClass", cabinClass);
    qs.set("currency", currency);
    if (nonStop) qs.set("nonStop", "true");

    if (effectiveTripType === "multi-city") {
      if (segments.length < 2) {
        setError("Add at least two flight legs for a multi-city itinerary.");
        return;
      }
      for (let i = 0; i < segments.length; i++) {
        if (segments[i].origin === segments[i].destination) {
          setError(
            `Flight ${i + 1}: departure and arrival airports must differ.`
          );
          return;
        }
        if (!segments[i].departureDate) {
          setError(`Flight ${i + 1}: select a departure date.`);
          return;
        }
      }
      qs.set("origin", segments[0].origin);
      qs.set("destination", segments[0].destination);
      qs.set("departureDate", segments[0].departureDate);
      qs.set("segments", JSON.stringify(segments));
    } else {
      if (origin === destination) {
        setError("Departure and destination airports must be different.");
        return;
      }
      if (!departureDate) {
        setError("Please select a departure date.");
        return;
      }
      if (
        effectiveTripType === "round-trip" &&
        returnDate &&
        returnDate < departureDate
      ) {
        setError("Return date must be on or after the departure date.");
        return;
      }
      qs.set("origin", origin);
      qs.set("destination", destination);
      qs.set("departureDate", departureDate);
      if (effectiveTripType === "round-trip") {
        qs.set(
          "returnDate",
          returnDate || addDaysToIsoDate(departureDate, 7)
        );
      }
    }

    onSubmitted?.();
    router.push(`/flights?${qs.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-slate-200/90 bg-white shadow-xl ${
        compact ? "p-3.5 sm:p-5" : "p-4 sm:p-7"
      }`}
    >
      {/* Top Row: Trip Type Tabs + Travelers/Cabin + Direct Toggle */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Trip type"
          className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto"
        >
          {(
            [
              { id: "round-trip", label: "Round-trip" },
              { id: "one-way", label: "One-way" },
              { id: "multi-city", label: "Multi-city" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tripType === tab.id}
              onClick={() => handleTripTypeTab(tab.id)}
              className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-bold transition sm:px-3.5 sm:py-1.5 sm:text-sm ${
                tripType === tab.id
                  ? "bg-navy-900 text-white shadow-sm"
                  : "text-slate-600 hover:text-navy-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          {/* Travelers & Cabin Popover */}
          <div ref={popoverRef} className="relative flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => setTravelersOpen((p) => !p)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy-900 transition hover:border-cobalt-400 hover:bg-white sm:inline-flex sm:w-auto sm:text-sm"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Users className="h-4 w-4 shrink-0 text-cobalt-600" />
                <span>
                  {totalTravelers}{" "}
                  {totalTravelers === 1 ? "Traveler" : "Travelers"}
                </span>
                <span className="text-slate-300">•</span>
                <span className="truncate text-cobalt-700">
                  {formatCabinLabel(cabinClass)}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {travelersOpen && (
              <div className="absolute left-0 z-40 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:right-0 sm:left-auto sm:w-80">
                <div className="space-y-4">
                  {[
                    {
                      label: "Adults",
                      sub: "Age 12+",
                      val: adults,
                      min: 1,
                      max: 9,
                      set: (n: number) => {
                        setAdults(n);
                        if (infants > n) setInfants(n);
                      },
                    },
                    {
                      label: "Children",
                      sub: "Ages 2–11",
                      val: childrenCount,
                      min: 0,
                      max: 8,
                      set: setChildrenCount,
                    },
                    {
                      label: "Infants",
                      sub: "Under 2 (on lap)",
                      val: infants,
                      min: 0,
                      max: adults,
                      set: setInfants,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between"
                    >
                      <div>
                        <div className="text-sm font-semibold text-navy-900">
                          {row.label}
                        </div>
                        <div className="text-xs text-slate-500">{row.sub}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={row.val <= row.min}
                          onClick={() =>
                            row.set(Math.max(row.min, row.val - 1))
                          }
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-navy-900 transition hover:border-cobalt-500 disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-5 text-center font-mono text-sm font-bold text-navy-900">
                          {row.val}
                        </span>
                        <button
                          type="button"
                          disabled={row.val >= row.max}
                          onClick={() =>
                            row.set(Math.min(row.max, row.val + 1))
                          }
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200 text-navy-900 transition hover:border-cobalt-500 disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Cabin Class
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        "ECONOMY",
                        "PREMIUM_ECONOMY",
                        "BUSINESS",
                        "FIRST",
                      ] as CabinClass[]
                    ).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCabinClass(c)}
                        className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          cabinClass === c
                            ? "border-cobalt-600 bg-cobalt-50 text-cobalt-700"
                            : "border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {formatCabinLabel(c)}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setTravelersOpen(false)}
                  className="mt-4 w-full cursor-pointer rounded-xl bg-navy-900 py-2.5 text-xs font-bold text-white transition hover:bg-navy-800"
                >
                  Done
                </button>
              </div>
            )}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600 select-none sm:text-sm">
            <input
              type="checkbox"
              checked={nonStop}
              onChange={(e) => setNonStop(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-cobalt-600 focus:ring-cobalt-500"
            />
            Nonstop only
          </label>
        </div>
      </div>

      {/* Main Fields */}
      {tripType !== "multi-city" ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Leaving From + Swap + Going To */}
          <div className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
            <AirportSelect
              label="Leaving from"
              value={origin}
              onChange={setOrigin}
              excludeCode={destination}
              compact={compact}
            />

            {/* Desktop horizontal swap */}
            <button
              type="button"
              onClick={swapAirports}
              aria-label="Swap origin and destination"
              className="absolute top-1/2 left-1/2 z-10 hidden h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-cobalt-600 shadow-md transition hover:scale-105 hover:border-cobalt-400 hover:bg-cobalt-50 sm:flex"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>

            {/* Mobile vertical swap */}
            <button
              type="button"
              onClick={swapAirports}
              aria-label="Swap origin and destination"
              className="absolute top-1/2 right-3.5 z-10 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-cobalt-600 shadow-md sm:hidden"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>

            <AirportSelect
              label="Going to"
              value={destination}
              onChange={setDestination}
              excludeCode={origin}
              compact={compact}
            />
          </div>

          {/* Departure & Return (with No-Return option) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5">
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 transition focus-within:border-cobalt-600 focus-within:ring-2 focus-within:ring-cobalt-100">
              <Calendar className="h-4 w-4 shrink-0 text-cobalt-600" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Departure
                </div>
                <input
                  type="date"
                  required
                  min={getTodayIsoDate()}
                  value={departureDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDepartureDate(next);
                    if (!noReturn && returnDate && returnDate < next) {
                      setReturnDate(addDaysToIsoDate(next, 5));
                    }
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-navy-900 focus:outline-none"
                />
              </div>
            </label>

            {/* Return Date OR "No return" option */}
            {!noReturn ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 transition focus-within:border-cobalt-600 focus-within:ring-2 focus-within:ring-cobalt-100">
                <Calendar className="h-4 w-4 shrink-0 text-cobalt-600" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Return
                    </span>
                    <button
                      type="button"
                      onClick={handleSetNoReturn}
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
                      title="Switch to one-way (no return date)"
                    >
                      <X className="h-2.5 w-2.5" />
                      No return
                    </button>
                  </div>
                  <input
                    type="date"
                    required
                    min={departureDate || getTodayIsoDate()}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full bg-transparent text-sm font-semibold text-navy-900 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleEnableReturn}
                className="flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-cobalt-400 hover:bg-cobalt-50/40"
              >
                <div className="flex items-center gap-2.5">
                  <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                  <div>
                    <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Return
                    </div>
                    <div className="text-sm font-semibold text-slate-600">
                      No return (One-way)
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-cobalt-600 shadow-xs border border-slate-200">
                  + Add
                </span>
              </button>
            )}
          </div>

          {/* Search CTA */}
          <div className="lg:col-span-2">
            <button
              type="submit"
              className="flex h-full min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-5 text-sm font-bold text-white shadow-md shadow-cobalt-600/25 transition hover:bg-cobalt-700 active:scale-[0.99]"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
          </div>
        </div>
      ) : (
        /* Multi-city builder */
        <div className="space-y-3">
          {segments.map((seg, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3 md:grid-cols-12"
            >
              <div className="flex items-center justify-between text-xs font-bold tracking-wider text-navy-900 uppercase md:col-span-1">
                <span>Leg {idx + 1}</span>
                {segments.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove leg ${idx + 1}`}
                    onClick={() =>
                      setSegments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600 md:hidden"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="md:col-span-4">
                <AirportSelect
                  label="From"
                  value={seg.origin}
                  onChange={(code) =>
                    setSegments((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, origin: code } : s
                      )
                    )
                  }
                  compact
                />
              </div>
              <div className="md:col-span-4">
                <AirportSelect
                  label="To"
                  value={seg.destination}
                  onChange={(code) =>
                    setSegments((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, destination: code } : s
                      )
                    )
                  }
                  compact
                />
              </div>
              <div className="flex items-center gap-2 md:col-span-3">
                <label className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                  <Calendar className="h-4 w-4 shrink-0 text-cobalt-600" />
                  <input
                    type="date"
                    required
                    min={
                      idx > 0
                        ? segments[idx - 1].departureDate
                        : getTodayIsoDate()
                    }
                    value={seg.departureDate}
                    onChange={(e) =>
                      setSegments((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, departureDate: e.target.value }
                            : s
                        )
                      )
                    }
                    className="w-full bg-transparent text-xs font-semibold text-navy-900 focus:outline-none"
                  />
                </label>
                {segments.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove leg ${idx + 1}`}
                    onClick={() =>
                      setSegments((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:text-rose-600 md:flex"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            {segments.length < 4 ? (
              <button
                type="button"
                onClick={() => {
                  const last = segments[segments.length - 1];
                  setSegments((prev) => [
                    ...prev,
                    {
                      origin: last?.destination || "DXB",
                      destination: last?.origin || "SIN",
                      departureDate: addDaysToIsoDate(
                        last?.departureDate || defaultDep,
                        4
                      ),
                    },
                  ]);
                }}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-cobalt-400 bg-cobalt-50/50 px-4 py-2.5 text-xs font-bold text-cobalt-700 transition hover:bg-cobalt-50"
              >
                <Plus className="h-4 w-4" />
                Add another flight
              </button>
            ) : (
              <span className="text-xs text-slate-500">
                Maximum 4 legs per multi-city search.
              </span>
            )}

            <button
              type="submit"
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-7 py-3 text-sm font-bold text-white shadow-md shadow-cobalt-600/25 transition hover:bg-cobalt-700 sm:w-auto"
            >
              <Search className="h-4 w-4" />
              Search Multi-City Flights
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
    </form>
  );
}
