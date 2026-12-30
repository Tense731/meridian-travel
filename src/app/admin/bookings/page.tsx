"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Edit3,
  Loader2,
  Plus,
  QrCode,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/context/AppContext";
import { COUNTRIES } from "@/data/aviation";
import {
  addDaysToIsoDate,
  formatCabinLabel,
  formatCurrency,
  formatDateShort,
  getTodayIsoDate,
} from "@/lib/format";
import type {
  BookingRecord,
  BookingStatus,
  CabinClass,
  CatalogFlightSchedule,
} from "@/types";

export default function AdminBookingsPage() {
  const { toast } = useApp();
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [schedules, setSchedules] = useState<CatalogFlightSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Edit booking modal
  const [editing, setEditing] = useState<BookingRecord | null>(null);
  const [editStatus, setEditStatus] = useState<BookingStatus>("TICKETED");
  const [editCabin, setEditCabin] = useState<CabinClass>("ECONOMY");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editNote, setEditNote] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Create booking modal
  const [creating, setCreating] = useState(false);
  const [newScheduleId, setNewScheduleId] = useState("");
  const [newDate, setNewDate] = useState(addDaysToIsoDate(getTodayIsoDate(), 4));
  const [newCabin, setNewCabin] = useState<CabinClass>("ECONOMY");
  const [newStatus, setNewStatus] = useState<
    "TICKETED" | "CONFIRMED" | "PENDING"
  >("TICKETED");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("+1 212 555 0199");
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newGender, setNewGender] = useState<
    "MALE" | "FEMALE" | "NON_BINARY" | "UNDISCLOSED"
  >("MALE");
  const [newDob, setNewDob] = useState("1991-04-12");
  const [newNationality, setNewNationality] = useState("United States");
  const [newPassport, setNewPassport] = useState("");
  const [newSeat, setNewSeat] = useState("14A");
  const [savingCreate, setSavingCreate] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set("q", query.trim());
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      const res = await fetch(`/api/admin/bookings?${qs.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        setBookings(d.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    fetch("/api/admin/flights")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.flights?.length) {
          setSchedules(d.flights);
          setNewScheduleId(d.flights[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const openEditor = (b: BookingRecord) => {
    setEditing(b);
    setEditStatus(b.status);
    setEditCabin(b.cabinClass);
    setEditEmail(b.contactEmail);
    setEditPhone(b.contactPhone);
    setEditNote(b.issuanceNote);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/bookings/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          cabinClass: editCabin,
          contactEmail: editEmail,
          contactPhone: editPhone,
          issuanceNote: editNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update booking");
      toast(
        `Updated ${editing.bookingReference} (${editStatus}) — QR verification synced.`,
        "success"
      );
      setEditing(null);
      loadBookings();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Update failed", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleQuickCancel = async (b: BookingRecord) => {
    if (
      !window.confirm(
        `Cancel booking ${b.bookingReference}? This immediately marks the QR verification page as cancelled.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/bookings/${b.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      toast(`Cancelled ${b.bookingReference}. QR verification updated.`, "info");
      loadBookings();
    } else {
      toast("Failed to cancel booking.", "error");
    }
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreate(true);
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduleId: newScheduleId,
          travelDate: newDate,
          cabinClass: newCabin,
          status: newStatus,
          contactEmail: newEmail,
          contactPhone: newPhone,
          passengers: [
            {
              passengerType: "ADULT",
              firstName: newFirstName,
              lastName: newLastName,
              dateOfBirth: newDob,
              gender: newGender,
              nationality: newNationality,
              passportNumber: newPassport || undefined,
              seatNumber: newSeat || undefined,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Booking creation failed");
      toast(
        `Created booking ${data.booking.bookingReference} (${data.booking.ticketNumber})!`,
        "success"
      );
      setCreating(false);
      setNewFirstName("");
      setNewLastName("");
      setNewEmail("");
      setNewPassport("");
      loadBookings();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Creation failed", "error");
    } finally {
      setSavingCreate(false);
    }
  };

  return (
    <AdminShell
      title="Bookings & Digital Tickets"
      subtitle="Create, edit, cancel, and search passenger bookings — all updates sync immediately with QR verification"
      actions={
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-700"
        >
          <Plus className="h-4 w-4" />
          Create Booking
        </button>
      }
    >
      {/* Search & Status Filter Bar */}
      <div className="card-elevated mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search booking ref, ticket number, passenger name, email, flight..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-4 pl-10 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["ALL", "TICKETED", "CONFIRMED", "PENDING", "CANCELLED", "REFUNDED"].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === st
                    ? "bg-navy-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Bookings Table */}
      <div className="card-elevated overflow-hidden rounded-2xl">
        {loading ? (
          <div className="flex py-16 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-cobalt-600" />
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No bookings match your search filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Booking Ref &amp; Ticket</th>
                  <th className="px-4 py-3.5">Passengers</th>
                  <th className="px-4 py-3.5">Route &amp; Flights</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Total Fare</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <div className="font-mono text-sm font-extrabold text-navy-900">
                        {b.bookingReference}
                      </div>
                      <div className="font-mono text-[11px] font-bold text-cobalt-700">
                        {b.ticketNumber}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatDateShort(b.createdAt)} •{" "}
                        {formatCabinLabel(b.cabinClass)}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {b.passengers.map((p) => (
                        <div key={p.id} className="font-semibold text-navy-900">
                          {p.firstName} {p.lastName}{" "}
                          <span className="font-mono text-[10px] text-slate-400">
                            ({p.seatNumber || "TBA"})
                          </span>
                        </div>
                      ))}
                      <div className="text-[11px] text-slate-500">
                        {b.contactEmail}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {b.slices.map((s) => (
                        <div
                          key={s.sliceIndex}
                          className="font-mono font-bold text-slate-800"
                        >
                          {s.origin} → {s.destination}{" "}
                          <span className="text-cobalt-700">
                            ({s.segments.map((x) => x.flightNumber).join("+")})
                          </span>
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-4 text-right font-mono text-sm font-extrabold text-navy-900">
                      {formatCurrency(b.grandTotal, b.currency)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditor(b)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-navy-900 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-cobalt-600" />
                          Edit
                        </button>
                        {b.status !== "CANCELLED" &&
                          b.status !== "REFUNDED" && (
                            <button
                              type="button"
                              onClick={() => handleQuickCancel(b)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                        <a
                          href={`/api/bookings/${encodeURIComponent(b.bookingReference)}/ticket?token=${encodeURIComponent(b.verificationToken)}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-cobalt-600 px-2.5 py-1.5 font-bold text-white hover:bg-cobalt-700"
                          title="Download PDF Itinerary"
                        >
                          <Download className="h-3.5 w-3.5" />
                          PDF
                        </a>
                        <Link
                          href={`/verify/${encodeURIComponent(b.verificationToken)}`}
                          className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          title="Open QR Verification Page"
                        >
                          <QrCode className="h-3.5 w-3.5" />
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

      {/* EDIT BOOKING MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-navy-900">
                  Edit Booking {editing.bookingReference}
                </h2>
                <div className="font-mono text-xs text-cobalt-700">
                  Ticket: {editing.ticketNumber}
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
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Booking Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as BookingStatus)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-navy-900"
                  >
                    <option value="TICKETED">TICKETED</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="PENDING">PENDING</option>
                    <option value="CANCELLED">CANCELLED</option>
                    <option value="REFUNDED">REFUNDED</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Cabin Class
                  </label>
                  <select
                    value={editCabin}
                    onChange={(e) => setEditCabin(e.target.value as CabinClass)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-navy-900"
                  >
                    <option value="ECONOMY">Economy</option>
                    <option value="PREMIUM_ECONOMY">Premium Economy</option>
                    <option value="BUSINESS">Business Class</option>
                    <option value="FIRST">First Class</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Ticket / Verification Note
                </label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-navy-900"
                />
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
                disabled={savingEdit}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
              >
                {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save &amp; Sync Verification
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE NEW BOOKING MODAL */}
      {creating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateBooking}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Create New Booking
              </h2>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Flight Schedule *
                </label>
                <select
                  required
                  value={newScheduleId}
                  onChange={(e) => setNewScheduleId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.flightNumber} ({s.origin} → {s.destination}) •{" "}
                      {s.aircraft} • Dep {s.departureTime}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Travel Date *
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
                  Cabin Class
                </label>
                <select
                  value={newCabin}
                  onChange={(e) => setNewCabin(e.target.value as CabinClass)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="ECONOMY">Economy</option>
                  <option value="PREMIUM_ECONOMY">Premium Economy</option>
                  <option value="BUSINESS">Business Class</option>
                  <option value="FIRST">First Class</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Passenger First Name *
                </label>
                <input
                  type="text"
                  required
                  value={newFirstName}
                  onChange={(e) => setNewFirstName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Passenger Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={newLastName}
                  onChange={(e) => setNewLastName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Contact Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Contact Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Date of Birth *
                </label>
                <input
                  type="date"
                  required
                  value={newDob}
                  onChange={(e) => setNewDob(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Sex *
                </label>
                <select
                  value={newGender}
                  onChange={(e) =>
                    setNewGender(
                      e.target.value as
                        | "MALE"
                        | "FEMALE"
                        | "NON_BINARY"
                        | "UNDISCLOSED"
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="NON_BINARY">Non-Binary (X)</option>
                  <option value="UNDISCLOSED">Undisclosed</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Nationality
                </label>
                <select
                  value={newNationality}
                  onChange={(e) => setNewNationality(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Passport Number (encrypted)
                </label>
                <input
                  type="text"
                  value={newPassport}
                  onChange={(e) => setNewPassport(e.target.value.toUpperCase())}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Seat
                  </label>
                  <input
                    type="text"
                    value={newSeat}
                    onChange={(e) => setNewSeat(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(
                        e.target.value as "TICKETED" | "CONFIRMED" | "PENDING"
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm"
                  >
                    <option value="TICKETED">TICKETED</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="PENDING">PENDING</option>
                  </select>
                </div>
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
                disabled={savingCreate}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
              >
                {savingCreate && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Create &amp; Issue Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
