"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Clock,
  Loader2,
  Plane,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { BookingStepper } from "@/components/BookingStepper";
import { AirlineBadge } from "@/components/AirlineBadge";
import { useApp } from "@/context/AppContext";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDuration,
  formatSexLabel,
  formatTimeShort,
} from "@/lib/format";

function maskPassportPreview(num?: string): string {
  if (!num) return "Not provided";
  if (num.length <= 4) return "••••";
  return `${"•".repeat(Math.max(4, num.length - 4))}${num.slice(-4)}`;
}

export default function BookingSummaryPage() {
  const router = useRouter();
  const { draft, setDraft, currency, toast } = useApp();

  const [bookingMode, setBookingMode] = useState<
    "INSTANT_CONFIRM" | "HOLD_PENDING"
  >("INSTANT_CONFIRM");
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!draft || draft.passengers.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Plane className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
          Booking Draft Incomplete
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please select a flight and fill in passenger information first.
        </p>
        <Link
          href="/flights"
          className="mt-6 inline-flex rounded-xl bg-cobalt-600 px-6 py-3 text-sm font-bold text-white"
        >
          Search Flights
        </Link>
      </div>
    );
  }

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!agreedTerms) {
      setError("Please confirm passenger details before completing booking.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offer: draft.offer,
          tripType: draft.searchParams.tripType,
          contactEmail: draft.contactEmail,
          contactPhone: draft.contactPhone,
          passengers: draft.passengers,
          bookingMode,
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to complete booking");
      }

      const created = data.booking;
      setDraft(null);
      toast(
        `Ticket ${created.ticketNumber} issued (${created.bookingReference})!`,
        "success"
      );
      router.push(
        `/booking/confirmation/${encodeURIComponent(created.bookingReference)}?token=${encodeURIComponent(created.verificationToken)}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Booking submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <BookingStepper currentStep={3} />

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/booking/passengers"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-cobalt-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Edit Passenger Details
            </Link>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">
              Review &amp; Confirm Booking
            </h1>
          </div>
        </div>

        <form
          onSubmit={handleConfirmBooking}
          className="grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          {/* Left Review */}
          <div className="space-y-6 lg:col-span-8">
            {/* Selected Flights */}
            <section className="card-elevated rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Flight Itinerary
              </h2>
              <div className="mt-4 space-y-4">
                {draft.offer.slices.map((slice) => (
                  <div
                    key={slice.sliceIndex}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-2 text-xs">
                      <span className="font-bold text-navy-900 uppercase">
                        {slice.label} • {formatDateReadable(slice.departureAt)}
                      </span>
                      <span className="font-semibold text-cobalt-700">
                        {formatCabinLabel(draft.offer.cabinClass)} •{" "}
                        {formatDuration(slice.totalDurationMinutes)}
                      </span>
                    </div>
                    <div className="space-y-3">
                      {slice.segments.map((seg) => (
                        <div
                          key={seg.segmentId}
                          className="flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <AirlineBadge code={seg.airlineCode} size="sm" />
                            <div>
                              <div className="text-sm font-bold text-navy-900">
                                {seg.airlineName}{" "}
                                <span className="font-mono text-cobalt-700">
                                  {seg.flightNumber}
                                </span>
                              </div>
                              <div className="text-xs text-slate-500">
                                {seg.aircraft}
                              </div>
                            </div>
                          </div>
                          <div className="text-right text-xs">
                            <div className="font-mono text-sm font-extrabold text-navy-900">
                              {seg.origin} {formatTimeShort(seg.departureAt)} →{" "}
                              {seg.destination} {formatTimeShort(seg.arrivalAt)}
                            </div>
                            <div className="text-slate-500">
                              Terminal {seg.originTerminal || "TBA"} → Terminal{" "}
                              {seg.destinationTerminal || "TBA"}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Passenger Manifest */}
            <section className="card-elevated rounded-2xl p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Passengers ({draft.passengers.length})
                </h2>
                <Link
                  href="/booking/passengers"
                  className="text-xs font-bold text-cobalt-600 hover:underline"
                >
                  Edit
                </Link>
              </div>
              <div className="mt-4 divide-y divide-slate-100">
                {draft.passengers.map((p, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-navy-900">
                        {p.firstName} {p.lastName}{" "}
                        <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {p.passengerType}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Sex: {formatSexLabel(p.gender)} • {p.nationality} • DOB{" "}
                        {p.dateOfBirth} • Passport{" "}
                        <span className="font-mono">
                          {maskPassportPreview(p.passportNumber)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <div>Seat pref: {p.seatPreference || "Standard"}</div>
                      {p.specialAssistance && p.specialAssistance.length > 0 && (
                        <div className="font-medium text-cobalt-700">
                          {p.specialAssistance.join(", ")}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                Primary Contact: <strong>{draft.contactEmail}</strong> •{" "}
                <strong>{draft.contactPhone}</strong>
              </div>
            </section>

            {/* Baggage & Conditions */}
            <section className="card-elevated rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Baggage & Cancellation Conditions
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold text-navy-900">
                    <Briefcase className="h-4 w-4 text-cobalt-600" />
                    Included Baggage Allowance
                  </div>
                  <p className="mt-2 text-slate-700">
                    {draft.offer.baggage.summary}
                  </p>
                  <p className="mt-1 text-slate-500">
                    Carry-on up to {draft.offer.baggage.carryOnWeightKg}kg;
                    checked baggage up to {draft.offer.baggage.checkedWeightKg}
                    kg per piece.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold text-navy-900">
                    <ShieldCheck className="h-4 w-4 text-cobalt-600" />
                    Cancellation & Changes
                  </div>
                  <p className="mt-2 text-slate-700">
                    {draft.offer.conditions.summary}
                  </p>
                </div>
              </div>
            </section>

            {/* Digital Ticket Confirmation Mode */}
            <section className="card-elevated rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-navy-900">
                  <Ticket className="h-5 w-5 text-cobalt-600" />
                  Booking Confirmation Options
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Instant Issuance
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setBookingMode("INSTANT_CONFIRM")}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition ${
                    bookingMode === "INSTANT_CONFIRM"
                      ? "border-cobalt-600 bg-cobalt-50/60 ring-2 ring-cobalt-100"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-cobalt-600" />
                  <div>
                    <div className="text-sm font-bold text-navy-900">
                      Instant Digital E-Ticket
                    </div>
                    <div className="text-xs text-slate-500">
                      Immediately issue booking reference, ticket number, PDF
                      itinerary &amp; flight tracking
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setBookingMode("HOLD_PENDING")}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition ${
                    bookingMode === "HOLD_PENDING"
                      ? "border-cobalt-600 bg-cobalt-50/60 ring-2 ring-cobalt-100"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-cobalt-600" />
                  <div>
                    <div className="text-sm font-bold text-navy-900">
                      Save as Pending Hold
                    </div>
                    <div className="text-xs text-slate-500">
                      Hold reservation in Pending status for later confirmation
                    </div>
                  </div>
                </button>
              </div>

              <label className="mt-5 flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-slate-600">
                <input
                  type="checkbox"
                  checked={agreedTerms}
                  onChange={(e) => setAgreedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-cobalt-600"
                />
                <span>
                  I confirm that all passenger details are accurate and agree to
                  Meridian Travel&apos;s baggage and cancellation terms.
                </span>
              </label>

              {error && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}
            </section>
          </div>

          {/* Right Fare Breakdown & Confirm Button */}
          <aside className="lg:col-span-4">
            <div className="card-elevated sticky top-24 rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Fare Summary
              </h2>

              <div className="mt-4 space-y-2.5 text-sm">
                {draft.offer.pricing.adults > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Adults ({draft.offer.pricing.adults} ×{" "}
                      {formatCurrency(draft.offer.pricing.perAdultBase, currency)})
                    </span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(
                        draft.offer.pricing.adults *
                          draft.offer.pricing.perAdultBase,
                        currency
                      )}
                    </span>
                  </div>
                )}
                {draft.offer.pricing.children > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Children ({draft.offer.pricing.children})</span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(
                        draft.offer.pricing.children *
                          draft.offer.pricing.perChildBase,
                        currency
                      )}
                    </span>
                  </div>
                )}
                {draft.offer.pricing.infants > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Infants ({draft.offer.pricing.infants})</span>
                    <span className="font-mono font-semibold text-navy-900">
                      {formatCurrency(
                        draft.offer.pricing.infants *
                          draft.offer.pricing.perInfantBase,
                        currency
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-100 pt-2.5 text-slate-600">
                  <span>Taxes & Airport Fees</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrency(
                      draft.offer.pricing.taxesAndFeesTotal,
                      currency
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Platform Fee</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrency(
                      draft.offer.pricing.serviceFeeTotal,
                      currency
                    )}
                  </span>
                </div>

                <div className="flex justify-between border-t border-slate-200 pt-3.5 text-lg font-extrabold text-navy-900">
                  <span>Total</span>
                  <span className="font-mono text-cobalt-700">
                    {formatCurrency(draft.offer.pricing.grandTotal, currency)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 py-3.5 text-sm font-bold text-white shadow-md shadow-cobalt-600/25 transition hover:bg-cobalt-700 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Issuing Digital Ticket...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {bookingMode === "HOLD_PENDING"
                      ? "Save Pending Reservation"
                      : "Confirm & Issue Ticket"}
                  </>
                )}
              </button>

              <p className="mt-3 text-center text-[11px] text-slate-500">
                Generates your booking reference, ticket number, downloadable
                PDF itinerary, and live flight tracking.
              </p>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
