"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ExternalLink,
  FastForward,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AirlineBadge } from "@/components/AirlineBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/context/AppContext";
import { AIRLINES, AIRPORTS } from "@/data/aviation";
import { formatTimeShort, getTodayIsoDate } from "@/lib/format";
import type { FlightOperationalStatus, FlightTrackingRecord } from "@/types";

const STATUSES: FlightOperationalStatus[] = [
  "SCHEDULED",
  "BOARDING",
  "DEPARTED",
  "IN_FLIGHT",
  "DELAYED",
  "LANDED",
  "ARRIVED",
  "CANCELLED",
];

export default function AdminTrackingPage() {
  const { toast } = useApp();
  const [records, setRecords] = useState<FlightTrackingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [editing, setEditing] = useState<FlightTrackingRecord | null>(null);
  const [status, setStatus] = useState<FlightOperationalStatus>("SCHEDULED");
  const [aircraft, setAircraft] = useState("Boeing 777-300ER");
  const [durationMinutes, setDurationMinutes] = useState(420);
  const [delayMinutes, setDelayMinutes] = useState(0);
  const [delayReason, setDelayReason] = useState("");
  const [depTerminal, setDepTerminal] = useState("");
  const [depGate, setDepGate] = useState("");
  const [arrTerminal, setArrTerminal] = useState("");
  const [arrGate, setArrGate] = useState("");
  const [baggageClaim, setBaggageClaim] = useState("");
  const [progressPercent, setProgressPercent] = useState(0);
  const [simAutoAdvance, setSimAutoAdvance] = useState(true);
  const [simSpeedMultiplier, setSimSpeedMultiplier] = useState(60);
  const [saving, setSaving] = useState(false);

  const [creating, setCreating] = useState(false);
  const [newAirline, setNewAirline] = useState("BA");
  const [newFlightNum, setNewFlightNum] = useState("BA112");
  const [newDate, setNewDate] = useState(getTodayIsoDate());
  const [newOrigin, setNewOrigin] = useState("JFK");
  const [newDest, setNewDest] = useState("LHR");
  const [newAircraft, setNewAircraft] = useState("Airbus A350-1000");
  const [newDuration, setNewDuration] = useState(420);
  const [newStatus, setNewStatus] =
    useState<FlightOperationalStatus>("IN_FLIGHT");
  const [newSpeed, setNewSpeed] = useState(60);

  const loadRecords = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/admin/tracking", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setRecords(d.records || []);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    const timer = setInterval(() => loadRecords(true), 5000);
    return () => clearInterval(timer);
  }, [loadRecords]);

  const openEditor = (r: FlightTrackingRecord) => {
    setEditing(r);
    setStatus(r.status);
    setAircraft(r.aircraft);
    setDurationMinutes(r.durationMinutes);
    setDelayMinutes(r.delayMinutes);
    setDelayReason(r.delayReason || "");
    setDepTerminal(r.departureTerminal || "");
    setDepGate(r.departureGate || "");
    setArrTerminal(r.arrivalTerminal || "");
    setArrGate(r.arrivalGate || "");
    setBaggageClaim(r.baggageClaim || "");
    setProgressPercent(Math.round(r.progressPercent));
    setSimAutoAdvance(r.simAutoAdvance);
    setSimSpeedMultiplier(r.simSpeedMultiplier);
  };

  const quickAction = async (
    r: FlightTrackingRecord,
    payload: Record<string, unknown>,
    msg: string
  ) => {
    const res = await fetch(`/api/admin/tracking/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const d = await res.json();
      setRecords(d.records || []);
      toast(msg, "success");
    } else {
      toast("Flight tracking action failed", "error");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/tracking/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          aircraft,
          durationMinutes,
          delayMinutes,
          delayReason,
          departureTerminal: depTerminal,
          departureGate: depGate,
          arrivalTerminal: arrTerminal,
          arrivalGate: arrGate,
          baggageClaim,
          progressPercent,
          simAutoAdvance,
          simSpeedMultiplier,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Update failed");
      setRecords(d.records || []);
      setEditing(null);
      toast(
        `Updated flight state for ${editing.flightNumber} (${status}, ${progressPercent}%)`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          airlineCode: newAirline,
          flightNumber: newFlightNum,
          flightDate: newDate,
          origin: newOrigin,
          destination: newDest,
          aircraft: newAircraft,
          durationMinutes: newDuration,
          status: newStatus,
          scheduledDeparture: `${newDate}T14:00:00`,
          departureTerminal: "T4",
          departureGate: "B12",
          arrivalTerminal: "T5",
          arrivalGate: "C22",
          baggageClaim: "Carousel 5",
          progressPercent:
            newStatus === "IN_FLIGHT"
              ? 25
              : newStatus === "DEPARTED"
                ? 4
                : newStatus === "LANDED"
                  ? 97
                  : newStatus === "ARRIVED"
                    ? 100
                    : 0,
          simAutoAdvance: newStatus !== "CANCELLED" && newStatus !== "ARRIVED",
          simSpeedMultiplier: newSpeed,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Could not create record");
      setRecords(d.records || []);
      setCreating(false);
      toast(
        `Created tracking record for ${newFlightNum.toUpperCase()}`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Flight Tracking Operations"
      subtitle="Manage aircraft progress, flight lifecycle status, update cadence, delays, and gates — synchronized globally"
      actions={
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-700"
        >
          <Plus className="h-4 w-4" />
          Add Tracked Flight
        </button>
      }
    >
      <div className="card-elevated overflow-hidden rounded-2xl">
        {loading ? (
          <div className="flex py-16 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-cobalt-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Flight &amp; Aircraft</th>
                  <th className="px-4 py-3.5">Route</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Flight Telemetry</th>
                  <th className="px-4 py-3.5">Progress &amp; Sync</th>
                  <th className="px-5 py-3.5 text-right">Operations Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <AirlineBadge code={r.airlineCode} size="sm" />
                        <div>
                          <div className="font-mono text-sm font-extrabold text-navy-900">
                            {r.flightNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {r.flightDate} • {r.aircraft}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono font-bold text-navy-900">
                        {r.origin} → {r.destination}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatTimeShort(r.scheduledDeparture)} → ETA{" "}
                        {formatTimeShort(r.estimatedArrival)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={r.status} />
                      {r.delayMinutes > 0 && (
                        <div className="mt-1 text-[10px] font-bold text-amber-700">
                          +{r.delayMinutes}m delay
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-slate-700">
                      <div>
                        {r.altitudeFeet.toLocaleString()} ft •{" "}
                        {r.groundSpeedKnots} kts
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {r.currentLat.toFixed(2)}, {r.currentLon.toFixed(2)} •
                        HDG {r.headingDegrees}°
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-cobalt-600"
                            style={{ width: `${r.progressPercent}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-cobalt-700">
                          {r.progressPercent.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        {r.simAutoAdvance
                          ? `Auto ${r.simSpeedMultiplier}×`
                          : "Paused"}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            quickAction(
                              r,
                              { simAutoAdvance: !r.simAutoAdvance },
                              `${r.flightNumber} auto-tracking ${r.simAutoAdvance ? "paused" : "resumed"}.`
                            )
                          }
                          title={
                            r.simAutoAdvance
                              ? "Pause auto-progression"
                              : "Resume auto-progression"
                          }
                          className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 bg-white p-1.5 text-navy-900 hover:bg-slate-50"
                        >
                          {r.simAutoAdvance ? (
                            <Pause className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            quickAction(
                              r,
                              { action: "advance_phase" },
                              `Advanced ${r.flightNumber} to next flight phase.`
                            )
                          }
                          title="Advance to next flight status phase"
                          className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 bg-white p-1.5 text-cobalt-600 hover:bg-cobalt-50"
                        >
                          <FastForward className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            quickAction(
                              r,
                              { action: "simulate_delay" },
                              `Applied +30m delay on ${r.flightNumber}.`
                            )
                          }
                          title="Apply +30m flight delay"
                          className="inline-flex cursor-pointer items-center rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            quickAction(
                              r,
                              { action: "reset" },
                              `Reset ${r.flightNumber} journey to Scheduled (0%).`
                            )
                          }
                          title="Reset flight journey to 0%"
                          className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditor(r)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1.5 font-bold text-white hover:bg-cobalt-600"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          Configure
                        </button>
                        <Link
                          href={`/track?flightNumber=${encodeURIComponent(r.flightNumber)}&flightDate=${r.flightDate}`}
                          className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          title="Watch on Live Map"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CONFIGURE FLIGHT TRACKING MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Configure Flight: {editing.flightNumber}
                </h2>
                <div className="text-xs text-slate-500">
                  {editing.origin} → {editing.destination} ({editing.flightDate}
                  )
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Interactive Progress Slider */}
              <div className="rounded-xl border border-cobalt-100 bg-cobalt-50/60 p-4">
                <div className="flex items-center justify-between text-xs font-bold text-navy-900">
                  <span>Journey Progress</span>
                  <span className="font-mono text-base text-cobalt-700">
                    {progressPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progressPercent}
                  onChange={(e) => setProgressPercent(Number(e.target.value))}
                  className="mt-2 w-full accent-cobalt-600"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>0% ({editing.origin})</span>
                  <span>50% (Cruise)</span>
                  <span>100% ({editing.destination})</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Flight Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as FlightOperationalStatus)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Playback Speed
                  </label>
                  <select
                    value={simSpeedMultiplier}
                    onChange={(e) =>
                      setSimSpeedMultiplier(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value={0}>0× (Static / Frozen)</option>
                    <option value={1}>1× (Real-Time)</option>
                    <option value={15}>15× (Moderate)</option>
                    <option value={60}>60× (Standard)</option>
                    <option value={180}>180× (Fast)</option>
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-navy-900">
                <input
                  type="checkbox"
                  checked={simAutoAdvance}
                  onChange={(e) => setSimAutoAdvance(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-cobalt-600"
                />
                Automatically advance status &amp; aircraft position on backend
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Aircraft
                  </label>
                  <input
                    type="text"
                    value={aircraft}
                    onChange={(e) => setAircraft(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Flight Duration (min)
                  </label>
                  <input
                    type="number"
                    min={45}
                    max={1200}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Delay Minutes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={delayMinutes}
                    onChange={(e) => setDelayMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Baggage Claim
                  </label>
                  <input
                    type="text"
                    value={baggageClaim}
                    onChange={(e) => setBaggageClaim(e.target.value)}
                    placeholder="Carousel 6"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Delay / Status Note
                  </label>
                  <input
                    type="text"
                    value={delayReason}
                    onChange={(e) => setDelayReason(e.target.value)}
                    placeholder="Optional operational status note"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Departure Terminal / Gate
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={depTerminal}
                      onChange={(e) => setDepTerminal(e.target.value)}
                      placeholder="T8"
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={depGate}
                      onChange={(e) => setDepGate(e.target.value)}
                      placeholder="B14"
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Arrival Terminal / Gate
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={arrTerminal}
                      onChange={(e) => setArrTerminal(e.target.value)}
                      placeholder="T5"
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={arrGate}
                      onChange={(e) => setArrGate(e.target.value)}
                      placeholder="C58"
                      className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Flight State
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE TRACKING RECORD MODAL */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Create Flight Tracker
              </h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Airline
                </label>
                <select
                  value={newAirline}
                  onChange={(e) => setNewAirline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {AIRLINES.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Flight Number *
                </label>
                <input
                  type="text"
                  required
                  value={newFlightNum}
                  onChange={(e) => setNewFlightNum(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Origin
                </label>
                <select
                  value={newOrigin}
                  onChange={(e) => setNewOrigin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {AIRPORTS.map((a) => (
                    <option key={a.iata} value={a.iata}>
                      {a.iata} — {a.city}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Destination
                </label>
                <select
                  value={newDest}
                  onChange={(e) => setNewDest(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {AIRPORTS.map((a) => (
                    <option key={a.iata} value={a.iata}>
                      {a.iata} — {a.city}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Aircraft
                </label>
                <input
                  type="text"
                  required
                  value={newAircraft}
                  onChange={(e) => setNewAircraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Flight Date
                </label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={45}
                  value={newDuration}
                  onChange={(e) => setNewDuration(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Initial Status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) =>
                    setNewStatus(e.target.value as FlightOperationalStatus)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Playback Speed
                </label>
                <select
                  value={newSpeed}
                  onChange={(e) => setNewSpeed(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value={1}>1× Real-Time</option>
                  <option value={15}>15× Moderate</option>
                  <option value={60}>60× Standard</option>
                  <option value={180}>180× Fast</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Tracker
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
