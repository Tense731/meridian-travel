"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  DollarSign,
  Download,
  Loader2,
  Map,
  Plane,
  Radar,
  ShieldCheck,
  Ticket,
  Users,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCurrency, formatDateShort } from "@/lib/format";
import type { BookingRecord, SimulationSystemHealth } from "@/types";

interface AdminOverviewData {
  stats: {
    totalBookings: number;
    activeBookings: number;
    totalRevenueUsd: number;
    totalCustomers: number;
    totalPassengers: number;
    activeFlightSchedules: number;
    trackedFlightsCount: number;
    inFlightCount: number;
    delayedOrCancelledFlights: number;
  };
  statusCounts: Record<string, number>;
  trackingStatusCounts: Record<string, number>;
  topRoutes: Array<{ route: string; count: number; revenue: number }>;
  recentBookings: BookingRecord[];
  systemHealth: SimulationSystemHealth;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell
      title="Operations Overview"
      subtitle="Live dashboard statistics across bookings, passengers, flight schedules, and flight operations"
      actions={
        <Link
          href="/admin/bookings"
          className="inline-flex items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-700"
        >
          Manage Bookings
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      {loading || !data ? (
        <div className="flex py-20 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Primary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total Bookings",
                value: data.stats.totalBookings,
                sub: `${data.stats.activeBookings} active itineraries`,
                icon: Ticket,
                accent: "bg-cobalt-50 text-cobalt-600",
              },
              {
                label: "Total Booking Value",
                value: formatCurrency(data.stats.totalRevenueUsd, "USD"),
                sub: "Active itineraries",
                icon: DollarSign,
                accent: "bg-emerald-50 text-emerald-600",
              },
              {
                label: "Customers & Passengers",
                value: `${data.stats.totalCustomers} / ${data.stats.totalPassengers}`,
                sub: "Registered accounts / stored pax",
                icon: Users,
                accent: "bg-indigo-50 text-indigo-600",
              },
              {
                label: "Active Flight Ops",
                value: data.stats.trackedFlightsCount,
                sub: `${data.stats.inFlightCount} airborne • ${data.stats.delayedOrCancelledFlights} delayed/cancelled`,
                icon: Radar,
                accent: "bg-amber-50 text-amber-700",
              },
            ].map((kpi) => (
              <div key={kpi.label} className="card-elevated rounded-2xl p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-500">
                      {kpi.label}
                    </div>
                    <div className="mt-1.5 font-mono text-2xl font-extrabold text-navy-900">
                      {kpi.value}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{kpi.sub}</div>
                  </div>
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.accent}`}
                  >
                    <kpi.icon className="h-5 w-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recent Bookings Table */}
            <div className="card-elevated overflow-hidden rounded-2xl lg:col-span-8">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <h2 className="font-display text-base font-bold text-navy-900">
                  Recent Bookings
                </h2>
                <Link
                  href="/admin/bookings"
                  className="text-xs font-bold text-cobalt-600 hover:underline"
                >
                  View all →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    <tr>
                      <th className="px-5 py-3">Ref &amp; Ticket</th>
                      <th className="px-4 py-3">Passenger</th>
                      <th className="px-4 py-3">Route</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Value</th>
                      <th className="px-4 py-3 text-right">Ticket</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentBookings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="font-mono font-bold text-navy-900">
                            {b.bookingReference}
                          </div>
                          <div className="font-mono text-[10px] text-cobalt-700">
                            {b.ticketNumber}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatDateShort(b.createdAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700">
                          {b.passengers[0]
                            ? `${b.passengers[0].firstName} ${b.passengers[0].lastName}`
                            : "—"}
                          {b.passengers.length > 1
                            ? ` +${b.passengers.length - 1}`
                            : ""}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-700">
                          {b.slices[0]
                            ? `${b.slices[0].origin} → ${b.slices[0].destination}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold text-navy-900">
                          {formatCurrency(b.grandTotal, b.currency)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <a
                            href={`/api/bookings/${encodeURIComponent(b.bookingReference)}/ticket?token=${encodeURIComponent(b.verificationToken)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-cobalt-700 hover:bg-cobalt-50"
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Column: Status & Top Routes */}
            <div className="space-y-6 lg:col-span-4">
              <div className="card-elevated rounded-2xl p-5">
                <h2 className="font-display text-base font-bold text-navy-900">
                  Booking Status Distribution
                </h2>
                <div className="mt-4 space-y-3">
                  {Object.entries(data.statusCounts).map(([status, count]) => {
                    const pct =
                      data.stats.totalBookings > 0
                        ? Math.round((count / data.stats.totalBookings) * 100)
                        : 0;
                    return (
                      <div key={status}>
                        <div className="mb-1 flex justify-between text-xs font-semibold">
                          <span className="text-slate-700">{status}</span>
                          <span className="font-mono text-navy-900">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              status === "CONFIRMED" || status === "TICKETED"
                                ? "bg-emerald-500"
                                : status === "PENDING"
                                  ? "bg-amber-500"
                                  : "bg-rose-400"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card-elevated rounded-2xl p-5">
                <h2 className="font-display text-base font-bold text-navy-900">
                  Top Booked Corridors
                </h2>
                <div className="mt-3 space-y-2.5">
                  {data.topRoutes.map((r) => (
                    <div
                      key={r.route}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                    >
                      <span className="flex items-center gap-2 font-mono font-bold text-navy-900">
                        <Plane className="h-3.5 w-3.5 text-cobalt-600" />
                        {r.route}
                      </span>
                      <span className="font-mono text-slate-600">
                        {r.count} booking(s) •{" "}
                        <strong className="text-navy-900">
                          {formatCurrency(r.revenue, "USD")}
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* PLATFORM ENGINE & PERSISTENCE STATUS */}
          <div className="card-elevated rounded-2xl p-6">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-cobalt-600" />
              <div>
                <h2 className="font-display text-base font-bold text-navy-900">
                  Platform Infrastructure &amp; Persistence Status
                </h2>
                <p className="text-xs text-slate-500">
                  Self-contained architecture with persistent SQLite storage,
                  live route tracking, and interactive OpenStreetMap rendering.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  name: "Persistent Database",
                  status: data.systemHealth.database.engine,
                  detail:
                    "All bookings, passengers, schedules, and flight tracking states persist in SQLite.",
                  icon: Database,
                },
                {
                  name: "Flight Operations Engine",
                  status: "Active (Backend Persisted)",
                  detail:
                    "Synchronizes flight phases, geodesic movement, altitude, speed & ETA across all users.",
                  icon: Radar,
                },
                {
                  name: "Interactive Mapping",
                  status: data.systemHealth.mapping.provider,
                  detail:
                    "Zero paid API keys required — free interactive pan/zoom OpenStreetMap tiles.",
                  icon: Map,
                },
                {
                  name: "PII Field Encryption",
                  status: data.systemHealth.encryption.algorithm,
                  detail:
                    "Passport numbers and travel documents encrypted at rest with automatic masking.",
                  icon: ShieldCheck,
                },
              ].map((card) => (
                <div
                  key={card.name}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">
                      {card.name}
                    </span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-cobalt-700">
                    <card.icon className="h-3 w-3" />
                    {card.status}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    {card.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
