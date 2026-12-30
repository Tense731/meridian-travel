"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Loader2, Plus, Power, Search, Trash2, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AirlineBadge } from "@/components/AirlineBadge";
import { useApp } from "@/context/AppContext";
import { AIRLINES, AIRPORTS } from "@/data/aviation";
import { formatCurrency, formatDuration } from "@/lib/format";
import type { CatalogFlightSchedule } from "@/types";

export default function AdminFlightsPage() {
  const { toast } = useApp();
  const [flights, setFlights] = useState<CatalogFlightSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Shared create/edit form state
  const [airlineCode, setAirlineCode] = useState("BA");
  const [flightNumber, setFlightNumber] = useState("");
  const [origin, setOrigin] = useState("JFK");
  const [destination, setDestination] = useState("CDG");
  const [departureTime, setDepartureTime] = useState("18:15");
  const [arrivalTime, setArrivalTime] = useState("07:45");
  const [arrivalDayOffset, setArrivalDayOffset] = useState(1);
  const [durationMinutes, setDurationMinutes] = useState(450);
  const [aircraft, setAircraft] = useState("Boeing 787-9 Dreamliner");
  const [originTerminal, setOriginTerminal] = useState("T4");
  const [destinationTerminal, setDestinationTerminal] = useState("T2E");
  const [economyPriceUsd, setEconomyPriceUsd] = useState(610);
  const [businessPriceUsd, setBusinessPriceUsd] = useState(2680);
  const [seatsAvailable, setSeatsAvailable] = useState(18);

  const loadFlights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/flights", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setFlights(d.flights || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlights();
  }, [loadFlights]);

  const openCreate = () => {
    setEditingId(null);
    setAirlineCode("BA");
    setFlightNumber("");
    setOrigin("JFK");
    setDestination("CDG");
    setDepartureTime("18:15");
    setArrivalTime("07:45");
    setArrivalDayOffset(1);
    setDurationMinutes(450);
    setAircraft("Boeing 787-9 Dreamliner");
    setOriginTerminal("T4");
    setDestinationTerminal("T2E");
    setEconomyPriceUsd(610);
    setBusinessPriceUsd(2680);
    setSeatsAvailable(18);
    setModalMode("create");
  };

  const openEdit = (f: CatalogFlightSchedule) => {
    setEditingId(f.id);
    setAirlineCode(f.airlineCode);
    setFlightNumber(f.flightNumber);
    setOrigin(f.origin);
    setDestination(f.destination);
    setDepartureTime(f.departureTime);
    setArrivalTime(f.arrivalTime);
    setArrivalDayOffset(f.arrivalDayOffset);
    setDurationMinutes(f.durationMinutes);
    setAircraft(f.aircraft);
    setOriginTerminal(f.originTerminal);
    setDestinationTerminal(f.destinationTerminal);
    setEconomyPriceUsd(f.economyPriceUsd);
    setBusinessPriceUsd(f.businessPriceUsd);
    setSeatsAvailable(f.seatsAvailable);
    setModalMode("edit");
  };

  const toggleActive = async (f: CatalogFlightSchedule) => {
    const res = await fetch(`/api/admin/flights/${f.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !f.active }),
    });
    if (res.ok) {
      const d = await res.json();
      setFlights(d.flights || []);
      toast(
        `${f.flightNumber} ${f.active ? "paused" : "activated"} in schedule catalog.`,
        "info"
      );
    }
  };

  const handleDelete = async (f: CatalogFlightSchedule) => {
    if (!window.confirm(`Delete flight schedule ${f.flightNumber}?`)) {
      return;
    }
    const res = await fetch(`/api/admin/flights/${f.id}`, { method: "DELETE" });
    if (res.ok) {
      setFlights((prev) => prev.filter((x) => x.id !== f.id));
      toast(`Deleted ${f.flightNumber}`, "info");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        airlineCode,
        flightNumber,
        origin,
        destination,
        departureTime,
        arrivalTime,
        arrivalDayOffset,
        durationMinutes,
        aircraft,
        originTerminal,
        destinationTerminal,
        economyPriceUsd,
        premiumEconomyPriceUsd: Math.round(economyPriceUsd * 1.85),
        businessPriceUsd,
        firstPriceUsd: Math.round(businessPriceUsd * 2.1),
        seatsAvailable,
        baggageCheckedPieces: 1,
        baggageCheckedKg: 23,
        refundable: true,
      };

      const url =
        modalMode === "edit" && editingId
          ? `/api/admin/flights/${editingId}`
          : "/api/admin/flights";
      const method = modalMode === "edit" ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save schedule");
      setFlights(data.flights || []);
      setModalMode(null);
      toast(
        `${modalMode === "edit" ? "Updated" : "Added"} flight schedule ${flightNumber.toUpperCase()}`,
        "success"
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const filtered = flights.filter((f) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      f.flightNumber.toLowerCase().includes(q) ||
      f.origin.toLowerCase().includes(q) ||
      f.destination.toLowerCase().includes(q) ||
      f.aircraft.toLowerCase().includes(q)
    );
  });

  return (
    <AdminShell
      title="Flights, Routes & Schedules"
      subtitle="Create, edit, pause, or delete international routes, aircraft assignments, schedules, and cabin fares"
      actions={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-700"
        >
          <Plus className="h-4 w-4" />
          Add Flight Schedule
        </button>
      }
    >
      <div className="card-elevated mb-6 rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by flight number, IATA airport, or aircraft..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-4 pl-10 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
          />
        </div>
      </div>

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
                  <th className="px-5 py-3.5">Flight</th>
                  <th className="px-4 py-3.5">Route</th>
                  <th className="px-4 py-3.5">Schedule</th>
                  <th className="px-4 py-3.5">Aircraft</th>
                  <th className="px-4 py-3.5 text-right">Economy</th>
                  <th className="px-4 py-3.5 text-right">Business</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <AirlineBadge code={f.airlineCode} size="sm" />
                        <span className="font-mono text-sm font-extrabold text-navy-900">
                          {f.flightNumber}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-navy-900">
                      {f.origin} → {f.destination}
                      <div className="font-sans text-[10px] font-normal text-slate-400">
                        {f.originTerminal} → {f.destinationTerminal}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <div className="font-mono font-semibold">
                        {f.departureTime} → {f.arrivalTime}
                        {f.arrivalDayOffset > 0
                          ? ` (+${f.arrivalDayOffset}d)`
                          : ""}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatDuration(f.durationMinutes)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{f.aircraft}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-navy-900">
                      {formatCurrency(f.economyPriceUsd, "USD")}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-cobalt-700">
                      {formatCurrency(f.businessPriceUsd, "USD")}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          f.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {f.active ? "ACTIVE" : "PAUSED"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(f)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-navy-900 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-cobalt-600" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(f)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-bold text-navy-900 hover:bg-slate-50"
                        >
                          <Power className="h-3.5 w-3.5 text-cobalt-600" />
                          {f.active ? "Pause" : "Enable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(f)}
                          title="Delete schedule"
                          className="inline-flex cursor-pointer items-center rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                {modalMode === "edit"
                  ? `Edit Flight Schedule ${flightNumber}`
                  : "Add New Flight Schedule"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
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
                  value={airlineCode}
                  onChange={(e) => setAirlineCode(e.target.value)}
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
                  value={flightNumber}
                  onChange={(e) => setFlightNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. BA450"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Origin Airport
                </label>
                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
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
                  Destination Airport
                </label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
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
                  Origin Terminal
                </label>
                <input
                  type="text"
                  value={originTerminal}
                  onChange={(e) => setOriginTerminal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Destination Terminal
                </label>
                <input
                  type="text"
                  value={destinationTerminal}
                  onChange={(e) => setDestinationTerminal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Departure (HH:MM)
                </label>
                <input
                  type="time"
                  required
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Arrival (HH:MM)
                </label>
                <input
                  type="time"
                  required
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Duration (min)
                </label>
                <input
                  type="number"
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Arrival Day Offset
                </label>
                <select
                  value={arrivalDayOffset}
                  onChange={(e) => setArrivalDayOffset(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value={0}>Same day (+0)</option>
                  <option value={1}>Next day (+1)</option>
                  <option value={2}>+2 days</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Aircraft Type
                </label>
                <input
                  type="text"
                  required
                  value={aircraft}
                  onChange={(e) => setAircraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Economy Base (USD)
                </label>
                <input
                  type="number"
                  required
                  value={economyPriceUsd}
                  onChange={(e) => setEconomyPriceUsd(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Business Base (USD)
                </label>
                <input
                  type="number"
                  required
                  value={businessPriceUsd}
                  onChange={(e) => setBusinessPriceUsd(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Seats Available
                </label>
                <input
                  type="number"
                  min={0}
                  max={400}
                  value={seatsAvailable}
                  onChange={(e) => setSeatsAvailable(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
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
                Save Flight Schedule
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
