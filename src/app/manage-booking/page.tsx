"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  Download,
  Loader2,
  Plane,
  QrCode,
  Radar,
  Search,
  Ticket,
  XCircle,
} from "lucide-react";
import { AirlineBadge } from "@/components/AirlineBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/context/AppContext";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDuration,
  formatSexLabel,
  formatTimeShort,
} from "@/lib/format";
import type { BookingRecord } from "@/types";

export default function ManageBookingPage() {
  const { toast } = useApp();
  const [lookupMode, setLookupMode] = useState<"reference" | "ticket">(
    "reference"
  );
  const [reference, setReference] = useState("");
  const [ticketNumber, setTicketNumber] = useState("");
  const [lastName, setLastName] = useState("");

  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingRecord | null>(null);

  const performLookup = async (
    mode: "reference" | "ticket",
    refVal: string,
    ticketVal: string,
    surnameVal: string
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/bookings/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: mode === "reference" ? refVal : undefined,
          ticketNumber: mode === "ticket" ? ticketVal : undefined,
          lastName: surnameVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBooking(null);
        throw new Error(data.error || "Booking not found");
      }
      setBooking(data.booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(lookupMode, reference, ticketNumber, lastName);
  };

  const handleCancel = async () => {
    if (!booking) return;
    if (
      !window.confirm(
        `Cancel booking ${booking.bookingReference}? This immediately updates the booking and QR verification status.`
      )
    ) {
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch(
        `/api/bookings/${encodeURIComponent(booking.bookingReference)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "cancel",
            surname: lastName || booking.passengers[0]?.lastName,
            token: booking.verificationToken,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cancellation failed");
      setBooking(data.booking);
      toast(`Booking ${booking.bookingReference} cancelled.`, "info");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not cancel booking",
        "error"
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <section className="bg-navy-900 py-12 text-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
            <Ticket className="h-3.5 w-3.5" />
            Self-Service Itinerary Management
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">
            Manage Your Booking
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Retrieve your itinerary using your Meridian booking reference or
            ticket number and passenger surname to download PDF tickets, track
            your flight, or manage cancellations.
          </p>
        </div>
      </section>

      <div className="mx-auto -mt-8 max-w-5xl px-4 sm:px-6 lg:px-8">
        <form
          onSubmit={handleSubmit}
          className="card-elevated rounded-2xl p-6 sm:p-7"
        >
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="grid w-full grid-cols-2 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => setLookupMode("reference")}
                className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-bold transition sm:px-3.5 sm:py-1.5 ${
                  lookupMode === "reference"
                    ? "bg-navy-900 text-white"
                    : "text-slate-600 hover:text-navy-900"
                }`}
              >
                By Booking Reference
              </button>
              <button
                type="button"
                onClick={() => setLookupMode("ticket")}
                className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-bold transition sm:px-3.5 sm:py-1.5 ${
                  lookupMode === "ticket"
                    ? "bg-navy-900 text-white"
                    : "text-slate-600 hover:text-navy-900"
                }`}
              >
                By Ticket Number
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">Try sample:</span>
              <button
                type="button"
                onClick={() => {
                  setLookupMode("reference");
                  setReference("MRD-7K4P9Q");
                  setLastName("Morgan");
                  performLookup("reference", "MRD-7K4P9Q", "", "Morgan");
                }}
                className="cursor-pointer rounded-lg border border-cobalt-200 bg-cobalt-50 px-2.5 py-1 font-mono font-bold text-cobalt-700 hover:bg-cobalt-100"
              >
                MRD-7K4P9Q / Morgan
              </button>
              <button
                type="button"
                onClick={() => {
                  setLookupMode("reference");
                  setReference("MRD-9M2X5R");
                  setLastName("Okafor");
                  performLookup("reference", "MRD-9M2X5R", "", "Okafor");
                }}
                className="cursor-pointer rounded-lg border border-cobalt-200 bg-cobalt-50 px-2.5 py-1 font-mono font-bold text-cobalt-700 hover:bg-cobalt-100"
              >
                MRD-9M2X5R / Okafor
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            {lookupMode === "reference" ? (
              <div className="md:col-span-5">
                <label className="mb-1.5 block text-xs font-bold text-navy-900">
                  Booking Reference *
                </label>
                <input
                  type="text"
                  required
                  value={reference}
                  onChange={(e) => setReference(e.target.value.toUpperCase())}
                  placeholder="e.g. MRD-7K4P9Q"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm font-bold text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
            ) : (
              <div className="md:col-span-5">
                <label className="mb-1.5 block text-xs font-bold text-navy-900">
                  Ticket Number *
                </label>
                <input
                  type="text"
                  required
                  value={ticketNumber}
                  onChange={(e) => setTicketNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. MRD-TKT-125-7048291"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                />
              </div>
            )}

            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-bold text-navy-900">
                Passenger Surname (Last Name) *
              </label>
              <input
                type="text"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g. Morgan"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
              />
            </div>

            <div className="flex items-end md:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-700 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Find Booking
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </form>

        {booking && (
          <div className="card-elevated animate-fade-up mt-8 overflow-hidden rounded-3xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-navy-900 px-6 py-5 text-white">
              <div>
                <div className="text-[11px] font-bold tracking-widest text-blue-200 uppercase">
                  Booking Record Retrieved
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-3">
                  <span className="font-mono text-2xl font-extrabold">
                    {booking.bookingReference}
                  </span>
                  <StatusBadge status={booking.status} size="md" />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={`/api/bookings/${encodeURIComponent(booking.bookingReference)}/ticket?token=${encodeURIComponent(booking.verificationToken)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-cobalt-500"
                >
                  <Download className="h-4 w-4" />
                  Download PDF Ticket
                </a>
                <Link
                  href={`/track?bookingRef=${encodeURIComponent(booking.bookingReference)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <Radar className="h-4 w-4" />
                  Track Flight
                </Link>
                <Link
                  href={`/verify/${encodeURIComponent(booking.verificationToken)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <QrCode className="h-4 w-4" />
                  QR Verify
                </Link>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 text-xs sm:grid-cols-4">
                <div>
                  <div className="font-bold text-slate-500 uppercase">
                    Booking Reference
                  </div>
                  <div className="mt-1 font-mono font-bold text-navy-900">
                    {booking.bookingReference}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-500 uppercase">
                    Ticket Number
                  </div>
                  <div className="mt-1 font-mono font-bold text-cobalt-700">
                    {booking.ticketNumber}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-500 uppercase">
                    Cabin Class
                  </div>
                  <div className="mt-1 font-bold text-navy-900">
                    {formatCabinLabel(booking.cabinClass)}
                  </div>
                </div>
                <div>
                  <div className="font-bold text-slate-500 uppercase">
                    Total Fare
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold text-navy-900">
                    {formatCurrency(booking.grandTotal, booking.currency)}
                  </div>
                </div>
              </div>

              <h2 className="mt-6 text-xs font-bold tracking-widest text-slate-500 uppercase">
                Flight Itinerary
              </h2>
              <div className="mt-3 space-y-3">
                {booking.slices.map((slice) =>
                  slice.segments.map((seg) => (
                    <div
                      key={seg.segmentId}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <AirlineBadge code={seg.airlineCode} size="md" />
                        <div>
                          <div className="text-sm font-bold text-navy-900">
                            {seg.airlineName}{" "}
                            <span className="font-mono text-cobalt-700">
                              {seg.flightNumber}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            {slice.label} • {formatDateReadable(seg.departureAt)}{" "}
                            • {seg.aircraft}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-5">
                        <div>
                          <div className="font-mono text-lg font-extrabold text-navy-900">
                            {seg.origin} {formatTimeShort(seg.departureAt)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Terminal {seg.originTerminal || "TBA"}
                          </div>
                        </div>
                        <div className="text-center text-[11px] font-semibold text-slate-400">
                          <Plane className="mx-auto h-4 w-4 text-cobalt-600" />
                          {formatDuration(seg.durationMinutes)}
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-lg font-extrabold text-navy-900">
                            {seg.destination} {formatTimeShort(seg.arrivalAt)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Terminal {seg.destinationTerminal || "TBA"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <h2 className="mt-6 text-xs font-bold tracking-widest text-slate-500 uppercase">
                Passengers ({booking.passengers.length})
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {booking.passengers.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-navy-900">
                        {p.firstName} {p.lastName}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono font-bold text-cobalt-700">
                        Seat {p.seatNumber || "TBA"}
                      </span>
                    </div>
                    <div className="mt-1.5 text-slate-600">
                      {p.passengerType} • Sex: {formatSexLabel(p.gender)} •{" "}
                      {p.nationality} • Passport{" "}
                      <span className="font-mono">
                        {p.passportNumberMasked || "—"}
                      </span>
                    </div>
                    {p.specialAssistance.length > 0 && (
                      <div className="mt-1 font-medium text-cobalt-700">
                        Assistance: {p.specialAssistance.join(", ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <Briefcase className="h-4 w-4 text-cobalt-600" />
                  <span>
                    {booking.baggage.summary} • {booking.conditions.summary}
                  </span>
                </div>

                {booking.status !== "CANCELLED" &&
                  booking.status !== "REFUNDED" && (
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={handleCancel}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancelling ? "Cancelling..." : "Cancel Booking"}
                    </button>
                  )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
