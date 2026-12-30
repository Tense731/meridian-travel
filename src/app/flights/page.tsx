"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Loader2,
  Plane,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FlightSearchForm } from "@/components/FlightSearchForm";
import { AirlineBadge } from "@/components/AirlineBadge";
import { useApp } from "@/context/AppContext";
import {
  addDaysToIsoDate,
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDuration,
  formatTimeShort,
  getDayOffset,
  getTodayIsoDate,
} from "@/lib/format";
import type {
  CabinClass,
  FlightOffer,
  FlightSearchParams,
  SearchSegmentInput,
  TripType,
} from "@/types";

type SortMode =
  | "RECOMMENDED"
  | "PRICE_ASC"
  | "DURATION_ASC"
  | "DEP_EARLY"
  | "ARR_EARLY";

function FlightsSearchContent() {
  const router = useRouter();
  const urlParams = useSearchParams();
  const { currency, setDraft, toast } = useApp();

  const defaultDep = addDaysToIsoDate(getTodayIsoDate(), 7);
  const defaultRet = addDaysToIsoDate(getTodayIsoDate(), 14);

  const parsedSearch: FlightSearchParams = useMemo(() => {
    const tripType = (urlParams.get("tripType") as TripType) || "round-trip";
    const origin = (urlParams.get("origin") || "JFK").toUpperCase();
    const destination = (urlParams.get("destination") || "LHR").toUpperCase();
    const departureDate = urlParams.get("departureDate") || defaultDep;
    const returnDate =
      tripType === "round-trip"
        ? urlParams.get("returnDate") || defaultRet
        : undefined;
    let segments: SearchSegmentInput[] | undefined;
    const rawSeg = urlParams.get("segments");
    if (rawSeg) {
      try {
        segments = JSON.parse(rawSeg);
      } catch {
        segments = undefined;
      }
    }
    return {
      tripType,
      origin,
      destination,
      departureDate,
      returnDate,
      segments,
      adults: Math.max(1, parseInt(urlParams.get("adults") || "1", 10) || 1),
      children: Math.max(0, parseInt(urlParams.get("children") || "0", 10) || 0),
      infants: Math.max(0, parseInt(urlParams.get("infants") || "0", 10) || 0),
      cabinClass:
        (urlParams.get("cabinClass") as CabinClass) || "ECONOMY",
      nonStop: urlParams.get("nonStop") === "true",
      currency: urlParams.get("currency") || currency,
    };
  }, [urlParams, defaultDep, defaultRet, currency]);

  const initialAirlineFilter = urlParams.get("airline") || "";

  const [offers, setOffers] = useState<FlightOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filters & Sorting
  const [sortBy, setSortBy] = useState<SortMode>("RECOMMENDED");
  const [stopsFilter, setStopsFilter] = useState<"ANY" | "0" | "1">("ANY");
  const [selectedAirlines, setSelectedAirlines] = useState<string[]>(
    initialAirlineFilter ? [initialAirlineFilter] : []
  );
  const [depWindow, setDepWindow] = useState<
    "ALL" | "MORNING" | "AFTERNOON" | "EVENING" | "OVERNIGHT"
  >("ALL");
  const [refundableOnly, setRefundableOnly] = useState(false);
  const [checkedBagOnly, setCheckedBagOnly] = useState(false);
  const [maxPriceUsd, setMaxPriceUsd] = useState<number>(20000);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const searchKey = JSON.stringify(parsedSearch);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch("/api/flights/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: searchKey,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Flight search failed");
        return data;
      })
      .then((data) => {
        if (!active) return;
        const list = (data.offers || []) as FlightOffer[];
        setOffers(list);
        const highest = list.reduce(
          (m, o) => Math.max(m, o.pricing.grandTotal),
          1000
        );
        setMaxPriceUsd(Math.ceil(highest / 50) * 50 + 50);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load flights");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchKey]);

  const airlineFacets = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; minPrice: number; count: number }
    >();
    for (const o of offers) {
      const prev = map.get(o.validatingAirlineCode);
      if (!prev) {
        map.set(o.validatingAirlineCode, {
          code: o.validatingAirlineCode,
          name: o.validatingAirlineName,
          minPrice: o.pricing.grandTotal,
          count: 1,
        });
      } else {
        prev.count += 1;
        prev.minPrice = Math.min(prev.minPrice, o.pricing.grandTotal);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.minPrice - b.minPrice);
  }, [offers]);

  const highestAvailablePrice = useMemo(
    () =>
      Math.max(
        500,
        Math.ceil(
          offers.reduce((m, o) => Math.max(m, o.pricing.grandTotal), 1000) / 50
        ) *
          50 +
          50
      ),
    [offers]
  );

  const filteredOffers = useMemo(() => {
    return offers
      .filter((o) => {
        const maxStops = Math.max(...o.slices.map((s) => s.stops));
        if (stopsFilter === "0" && maxStops > 0) return false;
        if (stopsFilter === "1" && maxStops > 1) return false;
        if (o.pricing.grandTotal > maxPriceUsd) return false;
        if (
          selectedAirlines.length > 0 &&
          !selectedAirlines.includes(o.validatingAirlineCode)
        ) {
          return false;
        }
        if (refundableOnly && !o.conditions.refundable) return false;
        if (checkedBagOnly && o.baggage.checkedPieces < 1) return false;

        if (depWindow !== "ALL") {
          const depHour = parseInt(
            formatTimeShort(o.slices[0]?.departureAt || "12:00").slice(0, 2),
            10
          );
          if (depWindow === "OVERNIGHT" && depHour >= 6) return false;
          if (depWindow === "MORNING" && (depHour < 6 || depHour >= 12))
            return false;
          if (depWindow === "AFTERNOON" && (depHour < 12 || depHour >= 18))
            return false;
          if (depWindow === "EVENING" && depHour < 18) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const durA = a.slices.reduce((s, x) => s + x.totalDurationMinutes, 0);
        const durB = b.slices.reduce((s, x) => s + x.totalDurationMinutes, 0);
        switch (sortBy) {
          case "PRICE_ASC":
            return a.pricing.grandTotal - b.pricing.grandTotal;
          case "DURATION_ASC":
            return durA - durB;
          case "DEP_EARLY":
            return (a.slices[0]?.departureAt || "").localeCompare(
              b.slices[0]?.departureAt || ""
            );
          case "ARR_EARLY":
            return (a.slices[0]?.arrivalAt || "").localeCompare(
              b.slices[0]?.arrivalAt || ""
            );
          default: {
            // Recommended blends price, stops, and duration
            const scoreA =
              a.pricing.grandTotal +
              a.slices.reduce((s, x) => s + x.stops, 0) * 140 +
              durA * 0.25;
            const scoreB =
              b.pricing.grandTotal +
              b.slices.reduce((s, x) => s + x.stops, 0) * 140 +
              durB * 0.25;
            return scoreA - scoreB;
          }
        }
      });
  }, [
    offers,
    stopsFilter,
    maxPriceUsd,
    selectedAirlines,
    refundableOnly,
    checkedBagOnly,
    depWindow,
    sortBy,
  ]);

  const handleSelectOffer = async (offer: FlightOffer) => {
    setSelectingId(offer.id);
    try {
      const res = await fetch("/api/flights/price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offer }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to verify flight fare");
      }

      const verifiedOffer = data.verifiedOffer as FlightOffer;
      setDraft({
        offer: verifiedOffer,
        searchParams: parsedSearch,
        passengers: [],
        contactEmail: "",
        contactPhone: "",
      });

      if (data.priceChanged) {
        toast("Airline fare updated during live pricing verification.", "info");
      }
      router.push("/booking/passengers");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not select flight",
        "error"
      );
    } finally {
      setSelectingId(null);
    }
  };

  const resetFilters = () => {
    setStopsFilter("ANY");
    setSelectedAirlines([]);
    setDepWindow("ALL");
    setRefundableOnly(false);
    setCheckedBagOnly(false);
    setMaxPriceUsd(highestAvailablePrice);
  };

  const toggleAirline = (code: string) => {
    setSelectedAirlines((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-navy-900">
          <Filter className="h-4 w-4 text-cobalt-600" />
          Filter Flights
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-semibold text-cobalt-600 hover:underline"
        >
          Reset all
        </button>
      </div>

      {/* Stops */}
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
          Stops
        </div>
        <div className="space-y-2">
          {[
            { id: "ANY", label: "Any number of stops" },
            { id: "0", label: "Nonstop only" },
            { id: "1", label: "Up to 1 stop" },
          ].map((opt) => (
            <label
              key={opt.id}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
            >
              <input
                type="radio"
                name="stops"
                checked={stopsFilter === opt.id}
                onChange={() => setStopsFilter(opt.id as "ANY" | "0" | "1")}
                className="h-4 w-4 text-cobalt-600 focus:ring-cobalt-500"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Max Price */}
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
            Max Total Fare
          </span>
          <span className="font-mono text-xs font-bold text-navy-900">
            {formatCurrency(maxPriceUsd, currency)}
          </span>
        </div>
        <input
          type="range"
          min={250}
          max={highestAvailablePrice}
          step={50}
          value={Math.min(maxPriceUsd, highestAvailablePrice)}
          onChange={(e) => setMaxPriceUsd(Number(e.target.value))}
          className="w-full accent-cobalt-600"
        />
      </div>

      {/* Departure Time */}
      <div className="border-t border-slate-100 pt-4">
        <div className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
          Outbound Departure
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: "ALL", label: "Anytime" },
            { id: "MORNING", label: "Morning 06–12" },
            { id: "AFTERNOON", label: "Afternoon 12–18" },
            { id: "EVENING", label: "Evening 18–24" },
          ].map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() =>
                setDepWindow(
                  w.id as "ALL" | "MORNING" | "AFTERNOON" | "EVENING" | "OVERNIGHT"
                )
              }
              className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                depWindow === w.id
                  ? "border-cobalt-600 bg-cobalt-50 text-cobalt-700"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>
      </div>

      {/* Airlines */}
      {airlineFacets.length > 0 && (
        <div className="border-t border-slate-100 pt-4">
          <div className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
            Airlines
          </div>
          <div className="space-y-2.5">
            {airlineFacets.map((al) => (
              <label
                key={al.code}
                className="flex cursor-pointer items-center justify-between gap-2 text-sm"
              >
                <span className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedAirlines.includes(al.code)}
                    onChange={() => toggleAirline(al.code)}
                    className="h-4 w-4 rounded border-slate-300 text-cobalt-600"
                  />
                  <span className="truncate font-medium">{al.name}</span>
                </span>
                <span className="font-mono text-xs text-slate-500">
                  {formatCurrency(al.minPrice, currency)}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Flexibility & Baggage */}
      <div className="space-y-2.5 border-t border-slate-100 pt-4">
        <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
          Fare Perks
        </div>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={refundableOnly}
            onChange={(e) => setRefundableOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-cobalt-600"
          />
          Refundable fares only
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={checkedBagOnly}
            onChange={(e) => setCheckedBagOnly(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-cobalt-600"
          />
          Checked baggage included
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Search Header (Collapsible Summary on Mobile, Always Open on Desktop) */}
      <div className="border-b border-slate-200 bg-navy-900 py-4 sm:py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Mobile Compact Search Bar */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-white backdrop-blur-md md:hidden">
            <div className="min-w-0">
              <div className="truncate font-mono text-sm font-extrabold">
                {parsedSearch.tripType === "multi-city"
                  ? "Multi-City Itinerary"
                  : `${parsedSearch.origin} ${
                      parsedSearch.tripType === "round-trip" ? "↔" : "→"
                    } ${parsedSearch.destination}`}
              </div>
              <div className="truncate text-[11px] text-blue-200">
                {formatDateReadable(parsedSearch.departureDate)}
                {parsedSearch.tripType === "round-trip" && parsedSearch.returnDate
                  ? ` – ${formatDateReadable(parsedSearch.returnDate)}`
                  : " (One-way)"}
                {" • "}
                {parsedSearch.adults + parsedSearch.children + parsedSearch.infants}{" "}
                pax
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen((p) => !p)}
              className="shrink-0 cursor-pointer rounded-xl bg-cobalt-600 px-3.5 py-2 text-xs font-bold text-white"
            >
              {mobileSearchOpen ? "Close" : "Modify"}
            </button>
          </div>

          <div className={`${mobileSearchOpen ? "mt-3 block" : "hidden"} md:block`}>
            <FlightSearchForm
              initialValues={parsedSearch}
              compact
              onSubmitted={() => setMobileSearchOpen(false)}
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Desktop Sidebar Filters */}
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="card-elevated sticky top-24 rounded-2xl p-5">
              {filterPanel}
            </div>
          </aside>

          {/* Main Results Column */}
          <div className="lg:col-span-9">
            {/* Results Header + Sort */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs">
              <div>
                <h1 className="font-display text-lg font-bold text-navy-900">
                  {parsedSearch.tripType === "multi-city"
                    ? "Multi-City Flight Options"
                    : `${parsedSearch.origin} ${
                        parsedSearch.tripType === "round-trip" ? "↔" : "→"
                      } ${parsedSearch.destination}`}
                </h1>
                <p className="text-xs text-slate-500">
                  {loading
                    ? "Searching carriers..."
                    : `${filteredOffers.length} of ${offers.length} itineraries shown • ${
                        parsedSearch.adults +
                        parsedSearch.children +
                        parsedSearch.infants
                      } traveler(s) • ${formatCabinLabel(parsedSearch.cabinClass)}`}
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-navy-900 lg:hidden"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Filters
                </button>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  Sort by:
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                  >
                    <option value="RECOMMENDED">Recommended</option>
                    <option value="PRICE_ASC">Lowest Total Fare</option>
                    <option value="DURATION_ASC">Shortest Duration</option>
                    <option value="DEP_EARLY">Earliest Departure</option>
                    <option value="ARR_EARLY">Earliest Arrival</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Loading / Error / Empty / Results */}
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
                  >
                    <div className="flex justify-between">
                      <div className="h-6 w-48 rounded bg-slate-200" />
                      <div className="h-8 w-28 rounded bg-slate-200" />
                    </div>
                    <div className="mt-6 h-12 w-full rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
                <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
                <h2 className="mt-3 font-display text-lg font-bold text-rose-900">
                  Unable to load flights
                </h2>
                <p className="mt-1 text-sm text-rose-700">{error}</p>
              </div>
            ) : filteredOffers.length === 0 ? (
              <div className="card-elevated rounded-2xl p-10 text-center">
                <Plane className="mx-auto h-10 w-10 text-slate-300" />
                <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
                  No flights match your active filters
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Try widening your price range, clearing airline filters, or
                  including connecting flights.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cobalt-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-cobalt-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOffers.map((offer) => {
                  const isExpanded = expandedId === offer.id;
                  const isSelecting = selectingId === offer.id;
                  return (
                    <article
                      key={offer.id}
                      className="card-elevated card-elevated-hover overflow-hidden rounded-2xl"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12">
                        {/* Left Itinerary Slices */}
                        <div className="divide-y divide-slate-100 p-5 md:col-span-8 lg:col-span-9">
                          {offer.slices.map((slice) => {
                            const firstSeg = slice.segments[0];
                            const lastSeg =
                              slice.segments[slice.segments.length - 1];
                            const dayOffset = getDayOffset(
                              slice.departureAt,
                              slice.arrivalAt
                            );
                            const layoverCities = slice.segments
                              .slice(0, -1)
                              .map((s) => s.destination);

                            return (
                              <div
                                key={slice.sliceIndex}
                                className="py-3 first:pt-0 last:pb-0"
                              >
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <AirlineBadge
                                      code={firstSeg.airlineCode}
                                      size="sm"
                                    />
                                    <div>
                                      <span className="text-xs font-bold text-navy-900">
                                        {firstSeg.airlineName}
                                      </span>
                                      <span className="mx-1.5 text-slate-300">
                                        •
                                      </span>
                                      <span className="font-mono text-xs font-semibold text-slate-600">
                                        {slice.segments
                                          .map((s) => s.flightNumber)
                                          .join(" + ")}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                    {slice.label} •{" "}
                                    {formatDateReadable(slice.departureAt)}
                                  </span>
                                </div>

                                <div className="grid grid-cols-12 items-center gap-1.5 sm:gap-2">
                                  {/* Departure */}
                                  <div className="col-span-4">
                                    <div className="font-mono text-lg font-extrabold text-navy-900 sm:text-xl">
                                      {formatTimeShort(slice.departureAt)}
                                    </div>
                                    <div className="text-xs font-bold text-slate-700">
                                      {slice.origin}
                                      {firstSeg.originTerminal
                                        ? ` (${firstSeg.originTerminal})`
                                        : ""}
                                    </div>
                                    <div className="truncate text-[11px] text-slate-500">
                                      {firstSeg.originCity}
                                    </div>
                                  </div>

                                  {/* Timeline */}
                                  <div className="col-span-4 flex flex-col items-center text-center">
                                    <span className="text-[11px] font-semibold text-slate-500 sm:text-xs">
                                      {formatDuration(slice.totalDurationMinutes)}
                                    </span>
                                    <div className="my-1.5 flex w-full items-center gap-1">
                                      <span className="h-2 w-2 rounded-full border-2 border-cobalt-600 bg-white" />
                                      <span className="h-0.5 flex-1 bg-slate-200" />
                                      {slice.stops > 0 && (
                                        <>
                                          <span className="h-2 w-2 rounded-full bg-amber-500" />
                                          <span className="h-0.5 flex-1 bg-slate-200" />
                                        </>
                                      )}
                                      <Plane className="h-3.5 w-3.5 text-cobalt-600" />
                                    </div>
                                    <span
                                      className={`text-[10px] font-bold sm:text-[11px] ${
                                        slice.stops === 0
                                          ? "text-emerald-700"
                                          : "text-amber-700"
                                      }`}
                                    >
                                      {slice.stops === 0
                                        ? "Nonstop"
                                        : `${slice.stops} stop (${layoverCities.join(", ")})`}
                                    </span>
                                  </div>

                                  {/* Arrival */}
                                  <div className="col-span-4 text-right">
                                    <div className="font-mono text-lg font-extrabold text-navy-900 sm:text-xl">
                                      {formatTimeShort(slice.arrivalAt)}
                                      {dayOffset > 0 && (
                                        <sup className="ml-0.5 text-[10px] font-bold text-cobalt-600 sm:text-[11px]">
                                          +{dayOffset}d
                                        </sup>
                                      )}
                                    </div>
                                    <div className="text-xs font-bold text-slate-700">
                                      {slice.destination}
                                      {lastSeg.destinationTerminal
                                        ? ` (${lastSeg.destinationTerminal})`
                                        : ""}
                                    </div>
                                    <div className="truncate text-[11px] text-slate-500">
                                      {lastSeg.destinationCity}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {/* Perks Strip */}
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-3 text-xs">
                            <div className="flex flex-wrap items-center gap-3 text-slate-600">
                              <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                                <Briefcase className="h-3.5 w-3.5 text-cobalt-600" />
                                {offer.baggage.summary}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-medium ${
                                  offer.conditions.refundable
                                    ? "text-emerald-700"
                                    : "text-slate-500"
                                }`}
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {offer.conditions.refundable
                                  ? "Refundable option"
                                  : "24h free cancel"}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedId(isExpanded ? null : offer.id)
                              }
                              className="inline-flex items-center gap-1 font-bold text-cobalt-600 hover:text-cobalt-700"
                            >
                              {isExpanded ? "Hide details" : "Flight details"}
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Right Price & Select Column */}
                        <div className="flex flex-col justify-between border-t border-slate-100 bg-slate-50/70 p-5 md:col-span-4 md:border-t-0 md:border-l lg:col-span-3">
                          <div>
                            <div className="inline-block rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[11px] font-bold text-cobalt-700">
                              {offer.fareBrand}
                            </div>
                            <div className="mt-2 font-mono text-2xl font-extrabold text-navy-900">
                              {formatCurrency(offer.pricing.grandTotal, currency)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Total incl. taxes & fees (
                              {offer.pricing.adults +
                                offer.pricing.children +
                                offer.pricing.infants}{" "}
                              pax)
                            </div>
                            {offer.seatsRemaining <= 6 && (
                              <div className="mt-2 text-[11px] font-bold text-amber-700">
                                Only {offer.seatsRemaining} seats left at this
                                fare
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isSelecting}
                            onClick={() => handleSelectOffer(offer)}
                            className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-700 disabled:opacity-60"
                          >
                            {isSelecting ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Verifying Fare...
                              </>
                            ) : (
                              <>
                                Select Flight
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Expandable Leg-by-Leg & Fare Rules Drawer */}
                      {isExpanded && (
                        <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 text-xs">
                          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="space-y-3">
                              <div className="font-bold tracking-wider text-navy-900 uppercase">
                                Segment Breakdown
                              </div>
                              {offer.slices.map((slice) =>
                                slice.segments.map((seg) => (
                                  <div
                                    key={seg.segmentId}
                                    className="rounded-xl border border-slate-200 bg-white p-3"
                                  >
                                    <div className="flex items-center justify-between font-bold text-navy-900">
                                      <span>
                                        {seg.airlineName} {seg.flightNumber}
                                      </span>
                                      <span className="font-mono text-slate-500">
                                        {seg.aircraft}
                                      </span>
                                    </div>
                                    <div className="mt-1.5 text-slate-600">
                                      <div>
                                        <strong>Depart:</strong>{" "}
                                        {formatTimeShort(seg.departureAt)} —{" "}
                                        {seg.originName} ({seg.origin}), Terminal{" "}
                                        {seg.originTerminal || "TBA"}
                                      </div>
                                      <div>
                                        <strong>Arrive:</strong>{" "}
                                        {formatTimeShort(seg.arrivalAt)} —{" "}
                                        {seg.destinationName} ({seg.destination}
                                        ), Terminal{" "}
                                        {seg.destinationTerminal || "TBA"}
                                      </div>
                                      <div className="mt-1 flex items-center gap-2 text-slate-500">
                                        <Clock className="h-3.5 w-3.5" />
                                        Flight time:{" "}
                                        {formatDuration(seg.durationMinutes)} •{" "}
                                        {formatCabinLabel(seg.cabinClass)}
                                      </div>
                                    </div>
                                    {seg.layoverMinutesAfter ? (
                                      <div className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-800">
                                        Connection layover in {seg.destinationCity}{" "}
                                        ({seg.destination}):{" "}
                                        {formatDuration(seg.layoverMinutesAfter)}
                                      </div>
                                    ) : null}
                                  </div>
                                ))
                              )}
                            </div>

                            <div className="space-y-3">
                              <div className="font-bold tracking-wider text-navy-900 uppercase">
                                Fare Breakdown & Rules
                              </div>
                              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                                <div className="flex justify-between">
                                  <span className="text-slate-600">Base Fare</span>
                                  <span className="font-mono font-bold text-navy-900">
                                    {formatCurrency(
                                      offer.pricing.baseFareTotal,
                                      currency
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-600">
                                    Taxes & Airport Fees
                                  </span>
                                  <span className="font-mono font-bold text-navy-900">
                                    {formatCurrency(
                                      offer.pricing.taxesAndFeesTotal,
                                      currency
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-600">
                                    Platform Service Fee
                                  </span>
                                  <span className="font-mono font-bold text-navy-900">
                                    {formatCurrency(
                                      offer.pricing.serviceFeeTotal,
                                      currency
                                    )}
                                  </span>
                                </div>
                                <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-navy-900">
                                  <span>Total</span>
                                  <span className="font-mono text-cobalt-700">
                                    {formatCurrency(
                                      offer.pricing.grandTotal,
                                      currency
                                    )}
                                  </span>
                                </div>
                              </div>

                              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-slate-600">
                                <div className="font-bold text-navy-900">
                                  Cancellation & Change Policy
                                </div>
                                <p className="mt-1 leading-relaxed">
                                  {offer.conditions.summary}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex bg-navy-950/50 backdrop-blur-xs lg:hidden">
          <div className="ml-auto flex h-full w-full max-w-sm flex-col bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-base font-bold text-navy-900">
                Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{filterPanel}</div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-4 w-full rounded-xl bg-cobalt-600 py-3 text-sm font-bold text-white"
            >
              Show {filteredOffers.length} Flights
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FlightsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
        </div>
      }
    >
      <FlightsSearchContent />
    </Suspense>
  );
}
