"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Building2,
  Clock,
  Compass,
  Download,
  Gauge,
  Loader2,
  Luggage,
  MapPin,
  Mountain,
  Pause,
  Plane,
  Play,
  Radar,
  RefreshCw,
  Search,
  Ticket,
  XCircle,
} from "lucide-react";
import { AirportSelect } from "@/components/AirportSelect";
import { AirlineBadge } from "@/components/AirlineBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { FlightMap } from "@/components/FlightMap";
import {
  formatCabinLabel,
  formatCoordinates,
  formatDateReadable,
  formatDuration,
  formatTimeShort,
  getTodayIsoDate,
} from "@/lib/format";
import type { FlightOperationalStatus, FlightTrackingRecord } from "@/types";

interface LinkedBookingSummary {
  bookingReference: string;
  ticketNumber: string;
  status: string;
  sourceMode: string;
  cabinClass: string;
  verificationToken: string;
  passengers: Array<{
    firstName: string;
    lastName: string;
    seatNumber: string | null;
    passengerType: string;
  }>;
}

const LIFECYCLE_STAGES: Array<{
  id: FlightOperationalStatus;
  label: string;
}> = [
  { id: "SCHEDULED", label: "Scheduled" },
  { id: "BOARDING", label: "Boarding" },
  { id: "DEPARTED", label: "Departed" },
  { id: "IN_FLIGHT", label: "In-Flight" },
  { id: "LANDED", label: "Landed" },
  { id: "ARRIVED", label: "Arrived" },
];

function getStageIndex(status: FlightOperationalStatus): number {
  if (status === "DELAYED") return 1;
  if (status === "CANCELLED") return -1;
  return LIFECYCLE_STAGES.findIndex((s) => s.id === status);
}

function FlightTrackingContent() {
  const urlParams = useSearchParams();
  const initialFlight = urlParams.get("flightNumber") || "";
  const initialBookingRef = urlParams.get("bookingRef") || "";
  const initialDate = urlParams.get("flightDate") || getTodayIsoDate();

  const [searchTab, setSearchTab] = useState<"flight" | "booking" | "route">(
    initialBookingRef ? "booking" : "flight"
  );
  const [flightNumber, setFlightNumber] = useState(initialFlight || "BA178");
  const [flightDate, setFlightDate] = useState(initialDate);
  const [origin, setOrigin] = useState("JFK");
  const [destination, setDestination] = useState("LHR");
  const [bookingRef, setBookingRef] = useState(initialBookingRef);

  const [records, setRecords] = useState<FlightTrackingRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [linkedBookings, setLinkedBookings] = useState<LinkedBookingSummary[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [livePolling, setLivePolling] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");

  const activeQueryRef = useRef<string>("");

  const runSearch = useCallback(
    async (qs: URLSearchParams, silent = false) => {
      const qsStr = qs.toString();
      activeQueryRef.current = qsStr;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/tracking/search?${qsStr}`, {
          cache: "no-store",
        });
        const data = await res.json();
        const list = (data.records || []) as FlightTrackingRecord[];
        setRecords(list);
        setSelectedId((prev) =>
          prev && list.some((r) => r.id === prev) ? prev : (list[0]?.id ?? null)
        );
        setLinkedBookings(data.linkedBookings || []);
        setLastSyncedAt(new Date().toLocaleTimeString());
      } catch {
        if (!silent) {
          setRecords([]);
          setSelectedId(null);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const qs = new URLSearchParams();
    if (initialBookingRef) {
      qs.set("bookingRef", initialBookingRef);
    } else if (initialFlight) {
      qs.set("flightNumber", initialFlight);
      if (initialDate) qs.set("flightDate", initialDate);
    }
    runSearch(qs);
  }, [initialBookingRef, initialFlight, initialDate, runSearch]);

  // Poll backend simulation state every 3 seconds so every user stays smoothly synchronized
  useEffect(() => {
    if (!livePolling) return;
    const interval = setInterval(() => {
      const qs = new URLSearchParams(activeQueryRef.current);
      runSearch(qs, true);
    }, 3000);
    return () => clearInterval(interval);
  }, [livePolling, runSearch]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (searchTab === "flight") {
      if (flightNumber.trim()) qs.set("flightNumber", flightNumber.trim());
      if (flightDate) qs.set("flightDate", flightDate);
    } else if (searchTab === "route") {
      qs.set("origin", origin);
      qs.set("destination", destination);
      if (flightDate) qs.set("flightDate", flightDate);
    } else {
      if (bookingRef.trim()) qs.set("bookingRef", bookingRef.trim());
    }
    runSearch(qs);
  };

  const quickLookup = (params: {
    tab: "flight" | "booking";
    val: string;
    date?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params.tab === "flight") {
      setSearchTab("flight");
      setFlightNumber(params.val);
      const d = params.date || getTodayIsoDate();
      setFlightDate(d);
      qs.set("flightNumber", params.val);
      qs.set("flightDate", d);
    } else {
      setSearchTab("booking");
      setBookingRef(params.val);
      qs.set("bookingRef", params.val);
    }
    runSearch(qs);
  };

  const activeFlight =
    records.find((r) => r.id === selectedId) ?? records[0] ?? null;

  const activeStageIdx = activeFlight ? getStageIndex(activeFlight.status) : -1;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Header */}
      <section className="bg-navy-900 py-12 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
                <Radar className="h-3.5 w-3.5 text-blue-300" />
                Live Global Flight Radar • Interactive Route Map
              </div>
              <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
                Live Flight Tracker
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Track any booked flight or scheduled route in real time with
                smooth great-circle mapping, altitude and speed telemetry,
                live flight phase updates, and terminal &amp; gate details.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLivePolling((p) => !p)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  livePolling
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    : "border-white/20 bg-white/10 text-slate-200"
                }`}
              >
                {livePolling ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Auto-Sync On
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Auto-Sync Paused
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  runSearch(new URLSearchParams(activeQueryRef.current), true)
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                title="Refresh flight status now"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {lastSyncedAt || "Sync"}
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Search Form Card */}
        <form
          onSubmit={handleSearch}
          className="card-elevated rounded-2xl p-5 sm:p-6"
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="grid w-full grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto">
              {[
                { id: "flight", label: "Flight No." },
                { id: "booking", label: "Booking / Ticket" },
                { id: "route", label: "By Route" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setSearchTab(t.id as "flight" | "booking" | "route")
                  }
                  className={`cursor-pointer rounded-lg px-2.5 py-2 text-[11px] font-bold transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    searchTab === t.id
                      ? "bg-navy-900 text-white"
                      : "text-slate-600 hover:text-navy-900"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">Quick track:</span>
              {[
                { label: "BA178 (In-Flight)", val: "BA178", tab: "flight" as const },
                { label: "SQ317 (In-Flight)", val: "SQ317", tab: "flight" as const },
                { label: "EK202 (Boarding)", val: "EK202", tab: "flight" as const },
                { label: "LH401 (Delayed)", val: "LH401", tab: "flight" as const },
                { label: "Ref MRD-7K4P9Q", val: "MRD-7K4P9Q", tab: "booking" as const },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => quickLookup({ tab: chip.tab, val: chip.val })}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-bold text-navy-900 transition hover:border-cobalt-400 hover:bg-cobalt-50 hover:text-cobalt-700"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {searchTab === "flight" && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-5">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Airline &amp; Flight Number
                </label>
                <input
                  type="text"
                  required
                  value={flightNumber}
                  onChange={(e) => setFlightNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. BA178, EK202, LH401, SQ317"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm font-bold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Flight Date
                </label>
                <input
                  type="date"
                  value={flightDate}
                  onChange={(e) => setFlightDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
              <div className="flex items-end md:col-span-3">
                <button
                  type="submit"
                  className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-700"
                >
                  <Search className="h-4 w-4" />
                  Track Flight
                </button>
              </div>
            </div>
          )}

          {searchTab === "booking" && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-9">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Meridian Booking Reference or Ticket Number
                </label>
                <input
                  type="text"
                  required
                  value={bookingRef}
                  onChange={(e) => setBookingRef(e.target.value.toUpperCase())}
                  placeholder="e.g. MRD-7K4P9Q or MRD-TKT-125-7048291"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm font-bold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
              <div className="flex items-end md:col-span-3">
                <button
                  type="submit"
                  className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-5 text-sm font-bold text-white hover:bg-cobalt-700"
                >
                  <Ticket className="h-4 w-4" />
                  Track My Trip
                </button>
              </div>
            </div>
          )}

          {searchTab === "route" && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <AirportSelect
                  label="Departure Airport"
                  value={origin}
                  onChange={setOrigin}
                  compact
                />
              </div>
              <div className="md:col-span-4">
                <AirportSelect
                  label="Arrival Airport"
                  value={destination}
                  onChange={setDestination}
                  compact
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Date
                </label>
                <input
                  type="date"
                  value={flightDate}
                  onChange={(e) => setFlightDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
              <div className="flex items-end md:col-span-2">
                <button
                  type="submit"
                  className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-4 text-sm font-bold text-white hover:bg-cobalt-700"
                >
                  <Search className="h-4 w-4" />
                  Search
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Results */}
        {loading ? (
          <div className="flex py-20 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
          </div>
        ) : !activeFlight ? (
          <div className="card-elevated mt-6 rounded-2xl p-12 text-center">
            <Plane className="mx-auto h-11 w-11 text-slate-300" />
            <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
              No matching flight found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try one of the quick-track flights above or search using your
              Meridian booking reference.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Multi-record Selector */}
            {records.length > 1 && (
              <div className="space-y-2.5 lg:col-span-4">
                <div className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                  Tracked Flights ({records.length})
                </div>
                {records.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                      r.id === activeFlight.id
                        ? "border-cobalt-600 bg-white shadow-md ring-2 ring-cobalt-100"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <AirlineBadge code={r.airlineCode} size="sm" />
                        <div>
                          <div className="font-mono text-sm font-extrabold text-navy-900">
                            {r.flightNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {r.flightDate} • {r.progressPercent.toFixed(0)}%
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between font-mono text-xs font-bold text-navy-900">
                      <span>
                        {r.origin} {formatTimeShort(r.scheduledDeparture)}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span>
                        {r.destination} {formatTimeShort(r.estimatedArrival)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Main Operational Flight Panel */}
            <div
              className={`space-y-6 ${
                records.length > 1 ? "lg:col-span-8" : "lg:col-span-12"
              }`}
            >
              {/* Connected Customer Booking Card */}
              {linkedBookings.length > 0 && (
                <div className="rounded-2xl border border-cobalt-200 bg-cobalt-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cobalt-600 text-white">
                        <Ticket className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="text-[11px] font-bold tracking-wider text-cobalt-700 uppercase">
                          Connected Customer Booking
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="font-mono text-lg font-extrabold text-navy-900">
                            {linkedBookings[0].bookingReference}
                          </span>
                          <span className="font-mono text-xs font-bold text-cobalt-700">
                            ({linkedBookings[0].ticketNumber})
                          </span>
                          <StatusBadge status={linkedBookings[0].status} />
                          <span className="text-xs font-semibold text-slate-600">
                            • {formatCabinLabel(linkedBookings[0].cabinClass)}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-700">
                          Travelers:{" "}
                          {linkedBookings[0].passengers
                            .map(
                              (p) =>
                                `${p.firstName} ${p.lastName}${
                                  p.seatNumber ? ` (Seat ${p.seatNumber})` : ""
                                }`
                            )
                            .join(", ")}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`/api/bookings/${encodeURIComponent(linkedBookings[0].bookingReference)}/ticket?token=${encodeURIComponent(linkedBookings[0].verificationToken)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download PDF Ticket
                      </a>
                      <Link
                        href={`/booking/confirmation/${encodeURIComponent(linkedBookings[0].bookingReference)}?token=${encodeURIComponent(linkedBookings[0].verificationToken)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cobalt-200 bg-white px-4 py-2 text-xs font-bold text-navy-900 hover:bg-slate-50"
                      >
                        View Itinerary
                      </Link>
                    </div>
                  </div>
                </div>
              )}

              {/* Flight Telemetry & Map Card */}
              <div className="card-elevated overflow-hidden rounded-3xl">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-white px-6 py-5">
                  <div className="flex items-center gap-3.5">
                    <AirlineBadge code={activeFlight.airlineCode} size="lg" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="font-display text-2xl font-extrabold text-navy-900">
                          {activeFlight.airlineName}{" "}
                          <span className="font-mono text-cobalt-700">
                            {activeFlight.flightNumber}
                          </span>
                        </h2>
                        <StatusBadge status={activeFlight.status} size="md" />
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {formatDateReadable(activeFlight.flightDate)} •{" "}
                        {activeFlight.aircraft} • Scheduled duration{" "}
                        {formatDuration(activeFlight.durationMinutes)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Journey Progress
                    </div>
                    <div className="font-mono text-2xl font-extrabold text-cobalt-700">
                      {activeFlight.progressPercent.toFixed(1)}%
                    </div>
                  </div>
                </div>

                {/* Operational Delay / Cancellation Notices */}
                {activeFlight.status === "CANCELLED" && (
                  <div className="flex items-start gap-3 border-b border-rose-200 bg-rose-50 px-6 py-4 text-sm text-rose-900">
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    <div>
                      <strong className="font-bold">Flight Cancelled:</strong>{" "}
                      {activeFlight.delayReason ||
                        "This flight has been cancelled. Contact support for rebooking."}
                    </div>
                  </div>
                )}

                {activeFlight.delayMinutes > 0 &&
                  activeFlight.status !== "CANCELLED" && (
                    <div className="flex items-start gap-3 border-b border-amber-200 bg-amber-50 px-6 py-4 text-sm text-amber-900">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                      <div>
                        <strong className="font-bold">
                          Delay Reported (+{activeFlight.delayMinutes} min):
                        </strong>{" "}
                        {activeFlight.delayReason ||
                          "Schedule adjusted by flight operations."}
                      </div>
                    </div>
                  )}

                <div className="space-y-6 p-6">
                  {/* Lifecycle Status Progression Stepper */}
                  <div>
                    <div className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {LIFECYCLE_STAGES.map((stage, idx) => {
                        const completed = activeStageIdx > idx;
                        const current = activeFlight.status === stage.id;
                        return (
                          <div
                            key={stage.id}
                            className={`rounded-xl border px-2.5 py-2 text-center text-[11px] font-bold transition ${
                              current
                                ? "border-cobalt-600 bg-cobalt-600 text-white shadow-sm"
                                : completed
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-slate-200 bg-slate-50 text-slate-400"
                            }`}
                          >
                            {stage.label}
                          </div>
                        );
                      })}
                    </div>

                    <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                      <span className="font-mono text-navy-900">
                        {activeFlight.origin} ({activeFlight.originCity})
                      </span>
                      <span className="text-cobalt-700">
                        {activeFlight.status === "ARRIVED"
                          ? "Arrived at Destination Gate"
                          : activeFlight.status === "CANCELLED"
                            ? "Cancelled"
                            : `Est. ${formatDuration(activeFlight.estimatedMinutesRemaining)} remaining`}
                      </span>
                      <span className="font-mono text-navy-900">
                        {activeFlight.destination} (
                        {activeFlight.destinationCity})
                      </span>
                    </div>
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${
                          activeFlight.status === "CANCELLED"
                            ? "bg-rose-500"
                            : activeFlight.status === "DELAYED"
                              ? "bg-amber-500"
                              : "bg-gradient-to-r from-navy-900 to-cobalt-600"
                        }`}
                        style={{
                          width: `${Math.max(
                            activeFlight.status === "ARRIVED" ? 100 : 3,
                            activeFlight.progressPercent
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Interactive Leaflet + OpenStreetMap Animated Flight Map */}
                  <FlightMap flight={activeFlight} />

                  {/* Live Telemetry Metrics Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase">
                        <MapPin className="h-3.5 w-3.5 text-cobalt-600" />
                        Current Position
                      </div>
                      <div className="mt-1.5 font-mono text-sm font-extrabold text-navy-900">
                        {formatCoordinates(
                          activeFlight.currentLat,
                          activeFlight.currentLon
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {activeFlight.distanceRemainingKm.toLocaleString()} km
                        to {activeFlight.destination}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase">
                        <Mountain className="h-3.5 w-3.5 text-cobalt-600" />
                        Altitude
                      </div>
                      <div className="mt-1.5 font-mono text-lg font-extrabold text-navy-900">
                        {activeFlight.altitudeFeet.toLocaleString()}{" "}
                        <span className="text-xs font-semibold text-slate-500">
                          ft
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {Math.round(
                          activeFlight.altitudeFeet * 0.3048
                        ).toLocaleString()}{" "}
                        m MSL
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase">
                        <Gauge className="h-3.5 w-3.5 text-cobalt-600" />
                        Ground Speed
                      </div>
                      <div className="mt-1.5 font-mono text-lg font-extrabold text-navy-900">
                        {activeFlight.groundSpeedKnots}{" "}
                        <span className="text-xs font-semibold text-slate-500">
                          kts
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {Math.round(activeFlight.groundSpeedKnots * 1.852)} km/h
                        groundspeed
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase">
                        <Compass className="h-3.5 w-3.5 text-cobalt-600" />
                        Heading &amp; Sync
                      </div>
                      <div className="mt-1.5 font-mono text-lg font-extrabold text-navy-900">
                        {String(activeFlight.headingDegrees).padStart(3, "0")}°
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Activity className="h-3 w-3 text-emerald-600" />
                        {activeFlight.simAutoAdvance
                          ? "Live tracking active"
                          : "Status paused"}
                      </div>
                    </div>
                  </div>

                  {/* Departure & Arrival Operational Cards */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                      <div className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                        Departure Airport
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-mono text-3xl font-extrabold text-navy-900">
                          {activeFlight.origin}
                        </span>
                        <span className="text-sm font-bold text-slate-700">
                          {activeFlight.originCity}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {activeFlight.originName}
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs">
                        <div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <Clock className="h-3.5 w-3.5" />
                            Scheduled Departure
                          </div>
                          <div className="mt-1 font-mono text-base font-extrabold text-navy-900">
                            {formatTimeShort(activeFlight.scheduledDeparture)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Actual Departure</div>
                          <div className="mt-1 font-mono text-base font-extrabold text-cobalt-700">
                            {activeFlight.actualDeparture
                              ? formatTimeShort(activeFlight.actualDeparture)
                              : "Pending"}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <Building2 className="h-3.5 w-3.5" />
                            Terminal
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-navy-900">
                            {activeFlight.departureTerminal || "TBA"}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">Gate</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-navy-900">
                            {activeFlight.departureGate || "TBA"}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                      <div className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                        Arrival Airport
                      </div>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="font-mono text-3xl font-extrabold text-navy-900">
                          {activeFlight.destination}
                        </span>
                        <span className="text-sm font-bold text-slate-700">
                          {activeFlight.destinationCity}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {activeFlight.destinationName}
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs">
                        <div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <Clock className="h-3.5 w-3.5" />
                            Scheduled Arrival
                          </div>
                          <div className="mt-1 font-mono text-base font-extrabold text-navy-900">
                            {formatTimeShort(activeFlight.scheduledArrival)}
                          </div>
                        </div>
                        <div>
                          <div className="text-slate-500">
                            {activeFlight.actualArrival
                              ? "Actual Arrival"
                              : "Estimated Arrival"}
                          </div>
                          <div className="mt-1 font-mono text-base font-extrabold text-cobalt-700">
                            {formatTimeShort(
                              activeFlight.actualArrival ||
                                activeFlight.estimatedArrival
                            )}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <Building2 className="h-3.5 w-3.5" />
                            Terminal / Gate
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-navy-900">
                            {activeFlight.arrivalTerminal || "TBA"} • Gate{" "}
                            {activeFlight.arrivalGate || "TBA"}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-slate-500">
                            <Luggage className="h-3.5 w-3.5" />
                            Baggage Claim
                          </div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-navy-900">
                            {activeFlight.baggageClaim || "TBA"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
        </div>
      }
    >
      <FlightTrackingContent />
    </Suspense>
  );
}
