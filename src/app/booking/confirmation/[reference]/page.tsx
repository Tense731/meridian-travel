"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  Plane,
  Printer,
  QrCode,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { BookingStepper } from "@/components/BookingStepper";
import { AirlineBadge } from "@/components/AirlineBadge";
import { BrandLogo } from "@/components/BrandLogo";
import { StatusBadge } from "@/components/StatusBadge";
import { getAirline } from "@/data/aviation";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDateShort,
  formatDuration,
  formatSeatPreferenceLabel,
  formatSexLabel,
  formatTimeShort,
} from "@/lib/format";
import type { BookingRecord } from "@/types";

function ConfirmationContent() {
  const params = useParams<{ reference: string }>();
  const searchParams = useSearchParams();
  const reference = params?.reference || "";
  const token = searchParams.get("token") || "";
  const surname = searchParams.get("surname") || "";

  const [booking, setBooking] = useState<BookingRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reference) return;
    const qs = new URLSearchParams();
    if (token) qs.set("token", token);
    if (surname) qs.set("surname", surname);

    fetch(`/api/bookings/${encodeURIComponent(reference)}?${qs.toString()}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Unable to load booking");
        return data.booking as BookingRecord;
      })
      .then(async (b) => {
        setBooking(b);
        const verifyUrl = `${window.location.origin}/verify/${b.verificationToken}`;
        const url = await QRCode.toDataURL(verifyUrl, {
          width: 180,
          margin: 1,
          color: { dark: "#0B1F3A", light: "#FFFFFF" },
        });
        setQrDataUrl(url);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Booking not found");
      })
      .finally(() => setLoading(false));
  }, [reference, token, surname]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <AlertTriangle className="mx-auto h-12 w-12 text-amber-500" />
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
          Booking Not Accessible
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {error || "Please verify your booking using Manage Booking."}
        </p>
        <Link
          href="/manage-booking"
          className="mt-6 inline-flex rounded-xl bg-cobalt-600 px-6 py-3 text-sm font-bold text-white"
        >
          Go to Manage Booking
        </Link>
      </div>
    );
  }

  const pdfHref = `/api/bookings/${encodeURIComponent(booking.bookingReference)}/ticket?token=${encodeURIComponent(booking.verificationToken)}`;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <BookingStepper currentStep={4} />

      <div className="mx-auto max-w-5xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Top Confirmation Banner */}
        <div className="no-print mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600" />
              <div>
                <h1 className="font-display text-2xl font-extrabold text-emerald-950">
                  {booking.status === "PENDING"
                    ? "Reservation Saved (Pending)"
                    : "Booking Confirmed & Digital Ticket Ready"}
                </h1>
                <p className="mt-1 text-sm text-emerald-800">
                  Reference{" "}
                  <span className="font-mono font-bold">
                    {booking.bookingReference}
                  </span>{" "}
                  • Ticket{" "}
                  <span className="font-mono font-bold">
                    {booking.ticketNumber}
                  </span>{" "}
                  is saved and linked to live flight tracking.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={booking.status} size="md" />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <a
              href={pdfHref}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cobalt-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-700 sm:w-auto"
            >
              <Download className="h-4 w-4" />
              Download PDF Itinerary
            </a>
            <Link
              href={`/track?bookingRef=${encodeURIComponent(booking.bookingReference)}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-navy-800 sm:w-auto"
            >
              <Radar className="h-4 w-4" />
              Track Flight Live
            </Link>
            <Link
              href={`/verify/${encodeURIComponent(booking.verificationToken)}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-slate-50 sm:w-auto"
            >
              <QrCode className="h-4 w-4 text-cobalt-600" />
              Open QR Verification Page
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-slate-50 sm:w-auto"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        {/* AIRLINE-STYLE LUXURY DIGITAL TICKET DOCUMENT */}
        <article className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-navy-900/10">
          {/* Layered Luxury Navy-Cobalt Header Banner */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#07152B] via-[#0E2952] to-[#133D7A] px-6 py-7 text-white sm:px-8">
            <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-cobalt-500/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-amber-400/15 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <BrandLogo variant="light" size="md" showTagline />
              <div className="text-right">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-0.5 text-[10px] font-bold tracking-widest text-amber-200 uppercase">
                  Electronic Flight Itinerary &amp; Ticket
                </div>
                <div className="mt-1.5 font-mono text-2xl font-extrabold tracking-wider text-white sm:text-3xl">
                  {booking.bookingReference}
                </div>
              </div>
            </div>
          </div>
          <div className="h-1.5 w-full bg-gradient-to-r from-cobalt-600 via-sky-400 to-amber-400" />

          {/* Boarding-Pass Metadata + Perforated QR Verification Stub */}
          <div className="relative grid grid-cols-1 items-center gap-6 border-b border-dashed border-slate-300 bg-gradient-to-r from-cobalt-50/70 via-white to-slate-50 px-6 py-6 sm:px-8 md:grid-cols-12">
            {/* Scalloped Boarding-Pass Side Notches */}
            <span className="pointer-events-none absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full border border-slate-200 bg-slate-50 sm:block" />
            <span className="pointer-events-none absolute -right-3 -bottom-3 hidden h-6 w-6 rounded-full border border-slate-200 bg-slate-50 sm:block" />

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:col-span-9">
              <div className="rounded-xl border border-cobalt-100 bg-white/90 p-3 shadow-2xs">
                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Booking Reference
                </div>
                <div className="mt-1 font-mono text-sm font-extrabold text-navy-900">
                  {booking.bookingReference}
                </div>
              </div>
              <div className="rounded-xl border border-cobalt-100 bg-white/90 p-3 shadow-2xs">
                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Ticket Number
                </div>
                <div className="mt-1 font-mono text-xs font-extrabold text-cobalt-700 sm:text-sm">
                  {booking.ticketNumber}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 shadow-2xs">
                <div className="text-[10px] font-bold tracking-wider text-amber-800/80 uppercase">
                  Cabin &amp; Trip
                </div>
                <div className="mt-1 text-sm font-extrabold text-navy-900">
                  {formatCabinLabel(booking.cabinClass)}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3 shadow-2xs">
                <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Booking Status
                </div>
                <div className="mt-1">
                  <StatusBadge status={booking.status} />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 md:col-span-3 md:justify-end">
              {qrDataUrl && (
                <div className="overflow-hidden rounded-2xl border border-cobalt-200 bg-white text-center shadow-md">
                  <div className="bg-navy-900 px-3 py-1 text-[9px] font-bold tracking-widest text-sky-200 uppercase">
                    QR Verification
                  </div>
                  <div className="p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
                      alt="QR code to verify Meridian booking"
                      className="mx-auto h-24 w-24"
                    />
                    <div className="mt-1 text-[9px] font-bold tracking-widest text-cobalt-700 uppercase">
                      Scan to Verify
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Flight Segments */}
          <div className="relative overflow-hidden px-6 py-7 sm:px-8">
            {/* Subtle Diagonal Meridian Security Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
            >
              <div className="-rotate-24 text-center">
                <div className="font-display text-5xl font-extrabold tracking-[0.22em] text-navy-900/[0.035] uppercase sm:text-7xl">
                  MERIDIAN
                </div>
                <div className="mt-1 font-mono text-xs font-bold tracking-[0.35em] text-cobalt-700/[0.055] uppercase sm:text-sm">
                  {booking.bookingReference} • DIGITAL ITINERARY
                </div>
              </div>
            </div>

            <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="h-4 w-1.5 rounded-full bg-cobalt-600" />
                <h2 className="text-xs font-extrabold tracking-widest text-navy-900 uppercase">
                  Flight Itinerary
                </h2>
              </div>
              <span className="rounded-full bg-cobalt-50 px-3 py-0.5 text-[11px] font-bold text-cobalt-700">
                {booking.slices.reduce((sum, s) => sum + s.segments.length, 0)}{" "}
                Segment(s)
              </span>
            </div>
            <div className="mt-4 space-y-4">
              {booking.slices.map((slice) => {
                const isReturn = slice.sliceIndex > 0;
                return slice.segments.map((seg) => {
                  const airline = getAirline(seg.airlineCode);
                  const accentColor = airline?.primaryColor || "#1668E3";
                  return (
                    <div
                      key={seg.segmentId}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:shadow-md"
                      style={{ borderLeftWidth: "5px", borderLeftColor: accentColor }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/90 px-5 py-3">
                        <div className="flex items-center gap-3">
                          <AirlineBadge code={seg.airlineCode} size="sm" />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-navy-900">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase ${
                                  isReturn ? "bg-teal-600" : "bg-cobalt-600"
                                }`}
                              >
                                {slice.label}
                              </span>
                              <span>{seg.airlineName}</span>
                              <span className="font-mono text-cobalt-700">
                                {seg.flightNumber}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500">
                              Aircraft: {seg.aircraft}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-bold ${
                            seg.cabinClass === "BUSINESS" ||
                            seg.cabinClass === "FIRST"
                              ? "border-amber-200 bg-amber-50 text-amber-800"
                              : "border-cobalt-200 bg-cobalt-50 text-cobalt-700"
                          }`}
                        >
                          {formatCabinLabel(seg.cabinClass)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 items-center gap-4 px-5 py-5 sm:grid-cols-12">
                        <div className="sm:col-span-4">
                          <div className="flex items-baseline gap-2.5">
                            <span className="font-mono text-3xl font-extrabold text-navy-900">
                              {seg.origin}
                            </span>
                            <span className="font-mono text-lg font-extrabold text-cobalt-700">
                              {formatTimeShort(seg.departureAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-700">
                            {seg.originName}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>{formatDateReadable(seg.departureAt)}</span>
                            <span className="rounded-md bg-cobalt-50 px-2 py-0.5 text-[11px] font-bold text-cobalt-700">
                              Terminal {seg.originTerminal || "TBA"}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-center text-center sm:col-span-4">
                          <span
                            className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                              isReturn
                                ? "bg-teal-50 text-teal-700"
                                : "bg-cobalt-50 text-cobalt-700"
                            }`}
                          >
                            {formatDuration(seg.durationMinutes)}
                          </span>
                          <div className="my-2 flex w-full items-center gap-1.5">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-white ${
                                isReturn
                                  ? "border-teal-600"
                                  : "border-cobalt-600"
                              }`}
                            />
                            <span className="h-0.5 flex-1 border-t-2 border-dashed border-slate-300" />
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                                isReturn ? "bg-teal-600" : "bg-cobalt-600"
                              }`}
                            >
                              <Plane className="h-3.5 w-3.5" />
                            </span>
                            <span className="h-0.5 flex-1 border-t-2 border-dashed border-slate-300" />
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                isReturn ? "bg-teal-600" : "bg-cobalt-600"
                              }`}
                            />
                          </div>
                          <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                            Nonstop Service
                          </span>
                        </div>

                        <div className="sm:col-span-4 sm:text-right">
                          <div className="flex items-baseline gap-2.5 sm:justify-end">
                            <span className="font-mono text-3xl font-extrabold text-navy-900">
                              {seg.destination}
                            </span>
                            <span className="font-mono text-lg font-extrabold text-cobalt-700">
                              {formatTimeShort(seg.arrivalAt)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs font-semibold text-slate-700">
                            {seg.destinationName}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 sm:justify-end">
                            <span>{formatDateReadable(seg.arrivalAt)}</span>
                            <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700">
                              Terminal {seg.destinationTerminal || "TBA"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                });
              })}
            </div>

            {/* Detailed Passenger Manifest Cards */}
            <div className="mt-8 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="h-4 w-1.5 rounded-full bg-cobalt-600" />
                <h2 className="text-xs font-extrabold tracking-widest text-navy-900 uppercase">
                  Passenger Manifest &amp; APIS Details
                </h2>
              </div>
              <span className="rounded-full bg-cobalt-50 px-3 py-0.5 text-[11px] font-bold text-cobalt-700">
                {booking.passengers.length} Traveler(s)
              </span>
            </div>
            <div className="mt-3 space-y-3.5">
              {booking.passengers.map((p, idx) => {
                const specialCombined = [
                  ...p.specialAssistance,
                  ...(p.specialAssistanceNotes
                    ? [p.specialAssistanceNotes]
                    : []),
                ];
                return (
                  <div
                    key={p.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-l-4 border-emerald-500 bg-navy-900 px-4 py-2.5 text-white">
                      <div className="flex items-center gap-2.5">
                        <span className="rounded-md bg-cobalt-600 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase">
                          PAX {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="font-display text-sm font-bold tracking-wide">
                          {p.lastName.toUpperCase()} /{" "}
                          {p.firstName.toUpperCase()}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase">
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                          {p.passengerType}
                        </span>
                        <span className="rounded-md border border-sky-400/30 bg-white/10 px-2 py-0.5 text-sky-200">
                          {formatSexLabel(p.gender)}
                        </span>
                        <span className="rounded-md bg-sky-50 px-2 py-0.5 font-mono text-cobalt-700">
                          Seat {p.seatNumber || "TBA"}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-l-4 border-cobalt-600 p-4 text-xs sm:grid-cols-4">
                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Date of Birth
                        </div>
                        <div className="mt-0.5 font-semibold text-navy-900">
                          {p.dateOfBirth ? formatDateShort(p.dateOfBirth) : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Nationality
                        </div>
                        <div className="mt-0.5 font-semibold text-navy-900">
                          {p.nationality || "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Passport Number
                        </div>
                        <div className="mt-0.5 font-mono font-bold text-navy-900">
                          {p.passportNumberMasked || "Not provided"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Issuing Country &amp; Expiry
                        </div>
                        <div className="mt-0.5 font-semibold text-slate-700">
                          {p.passportIssuingCountry || p.nationality || "—"}
                          {p.passportExpiry
                            ? ` • Exp ${formatDateShort(p.passportExpiry)}`
                            : ""}
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Passenger Email
                        </div>
                        <div className="mt-0.5 truncate text-slate-700">
                          {p.email || booking.contactEmail}
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Phone Number
                        </div>
                        <div className="mt-0.5 font-mono text-slate-700">
                          {p.phone || booking.contactPhone}
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Seat &amp; Preference
                        </div>
                        <div className="mt-0.5 font-semibold text-cobalt-700">
                          {p.seatNumber || "At check-in"} (
                          {formatSeatPreferenceLabel(p.seatPreference)})
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-2.5">
                        <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Special Assistance &amp; Notes
                        </div>
                        <div
                          className={`mt-0.5 ${
                            specialCombined.length > 0
                              ? "font-semibold text-teal-700"
                              : "text-slate-500"
                          }`}
                        >
                          {specialCombined.length > 0
                            ? specialCombined.join(" — ")
                            : "Standard cabin service"}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Baggage & Fare Summary */}
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70 text-xs">
                <div className="flex items-center gap-2 border-b-2 border-teal-500 bg-navy-900 px-4 py-2.5 font-bold text-white">
                  <Briefcase className="h-4 w-4 text-teal-300" />
                  Baggage &amp; Booking Conditions
                </div>
                <div className="space-y-2 p-4">
                  <p className="font-bold text-navy-900">
                    {booking.baggage.summary}
                  </p>
                  <p className="text-slate-600">{booking.conditions.summary}</p>
                  <p className="text-slate-500">
                    Method:{" "}
                    <span className="font-semibold text-navy-900">
                      {booking.bookingMethod}
                    </span>
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-xs">
                <div className="flex items-center gap-2 border-b-2 border-amber-400 bg-navy-900 px-4 py-2.5 font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  Fare Summary ({booking.currency})
                </div>
                <div className="space-y-1.5 p-4">
                  <div className="flex justify-between text-slate-600">
                    <span>Base Airfare</span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(booking.baseFareTotal, booking.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Taxes &amp; Airport Fees</span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(
                        booking.taxesAndFeesTotal,
                        booking.currency
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Platform &amp; Desk Fee</span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(booking.serviceFeeTotal, booking.currency)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-cobalt-100 bg-cobalt-50 px-4 py-3 text-sm font-extrabold text-navy-900">
                  <span>TOTAL FARE</span>
                  <span className="font-mono text-base text-cobalt-700">
                    {formatCurrency(booking.grandTotal, booking.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4 text-[11px] text-slate-400">
              Sample itinerary generated by Meridian Travel (project showcase —
              not valid for actual airline boarding). Support: +44 7908 160906 •
              meridianair@support.com
            </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

export default function BookingConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
        </div>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}
