"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Loader2,
  Lock,
  Plane,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { AirlineBadge } from "@/components/AirlineBadge";
import { StatusBadge } from "@/components/StatusBadge";
import {
  formatCabinLabel,
  formatDateReadable,
  formatDuration,
  formatTimeShort,
} from "@/lib/format";
import type { BaggageAllowance, FlightItinerarySlice } from "@/types";

interface VerificationPayload {
  bookingReference: string;
  ticketNumber: string;
  status: string;
  sourceMode: "SIMULATION";
  issuanceNote: string;
  tripType: string;
  cabinClass: string;
  baggage: BaggageAllowance;
  slices: FlightItinerarySlice[];
  passengersMasked: Array<{
    displayName: string;
    passengerType: string;
    seatNumber: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

export default function VerifyBookingPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";
  const [data, setData] = useState<VerificationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadVerification = () => {
    if (!token) return;
    setLoading(true);
    fetch(`/api/verify/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.valid) {
          throw new Error(json.error || "Invalid verification token");
        }
        return json.verification as VerificationPayload;
      })
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Verification failed")
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="card-elevated rounded-3xl p-10">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-navy-900">
            Verification Failed
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {error ||
              "This QR code does not match any Meridian Travel booking record."}
          </p>
          <Link
            href="/manage-booking"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cobalt-600 px-6 py-3 text-sm font-bold text-white"
          >
            Lookup via Manage Booking
          </Link>
        </div>
      </div>
    );
  }

  const isCancelled = data.status === "CANCELLED" || data.status === "REFUNDED";

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Verification Status Banner */}
        <div
          className={`rounded-3xl border p-6 shadow-sm ${
            isCancelled
              ? "border-rose-200 bg-rose-50"
              : data.status === "PENDING"
                ? "border-amber-200 bg-amber-50"
                : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              {isCancelled ? (
                <AlertTriangle className="mt-0.5 h-8 w-8 shrink-0 text-rose-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-emerald-600" />
              )}
              <div>
                <div className="text-xs font-bold tracking-widest text-slate-600 uppercase">
                  Meridian QR Ticket Verification
                </div>
                <h1 className="mt-0.5 font-display text-2xl font-extrabold text-navy-900">
                  {isCancelled
                    ? "Booking Cancelled — Ticket No Longer Valid"
                    : data.status === "PENDING"
                      ? "Verified Record — Pending Confirmation"
                      : "Valid Meridian Digital Ticket"}
                </h1>
                <p className="mt-1 text-sm text-slate-700">
                  QR verification matched booking{" "}
                  <span className="font-mono font-bold text-navy-900">
                    {data.bookingReference}
                  </span>{" "}
                  (Ticket{" "}
                  <span className="font-mono font-bold text-cobalt-700">
                    {data.ticketNumber}
                  </span>
                  ). Status reflects live database updates.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={data.status} size="md" />
              <button
                type="button"
                onClick={loadVerification}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-navy-900 hover:bg-slate-50"
                title="Refresh booking status"
              >
                <RefreshCw className="h-3 w-3" />
                Refresh
              </button>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-600">
            Meridian Travel sample project record — not an official commercial
            airline reservation.
          </p>
        </div>

        {/* Details Card */}
        <div className="card-elevated mt-6 overflow-hidden rounded-3xl">
          <div className="grid grid-cols-2 gap-4 border-b border-slate-100 bg-slate-50/70 p-6 sm:grid-cols-4">
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Booking Reference
              </div>
              <div className="mt-1 font-mono text-base font-extrabold text-navy-900">
                {data.bookingReference}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Ticket Number
              </div>
              <div className="mt-1 font-mono text-xs font-extrabold text-cobalt-700 sm:text-sm">
                {data.ticketNumber}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Cabin Class
              </div>
              <div className="mt-1 text-sm font-bold text-navy-900">
                {formatCabinLabel(data.cabinClass)}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                Last Updated
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-700">
                {formatDateReadable(data.updatedAt)}
              </div>
            </div>
          </div>

          <div className="p-6">
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-blue-100 bg-cobalt-50/60 px-4 py-3 text-xs text-navy-900">
              <Lock className="h-4 w-4 shrink-0 text-cobalt-600" />
              <span>
                Sensitive traveler PII (passport numbers, date of birth, email,
                phone) is redacted on public QR verification pages.
              </span>
            </div>

            <h2 className="text-xs font-bold tracking-widest text-slate-500 uppercase">
              Verified Travelers ({data.passengersMasked.length})
            </h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {data.passengersMasked.map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
                >
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <div>
                    <div className="font-bold text-navy-900">
                      {p.displayName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {p.passengerType} • Seat{" "}
                      <span className="font-mono font-bold text-cobalt-700">
                        {p.seatNumber || "TBA"}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <h2 className="mt-7 text-xs font-bold tracking-widest text-slate-500 uppercase">
              Flight Segments
            </h2>
            <div className="mt-3 space-y-3">
              {data.slices.map((slice) =>
                slice.segments.map((seg) => (
                  <div
                    key={seg.segmentId}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4"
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
                          {formatDateReadable(seg.departureAt)} • {seg.aircraft}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div>
                        <div className="font-mono text-base font-extrabold text-navy-900">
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
                        <div className="font-mono text-base font-extrabold text-navy-900">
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

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Briefcase className="h-4 w-4 text-cobalt-600" />
                {data.baggage.summary}
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href={`/track?bookingRef=${encodeURIComponent(data.bookingReference)}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-cobalt-600"
                >
                  <Radar className="h-4 w-4" />
                  Track Flight
                </Link>
                <Link
                  href="/manage-booking"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-navy-900 transition hover:bg-slate-50"
                >
                  <Ticket className="h-4 w-4 text-cobalt-600" />
                  Manage Booking
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
