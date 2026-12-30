"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Loader2, Search, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/context/AppContext";
import { formatSexLabel } from "@/lib/format";
import { SPECIAL_ASSISTANCE_OPTIONS } from "@/data/aviation";

interface AdminPassengerRow {
  id: string;
  bookingId: string;
  bookingReference: string;
  bookingStatus: string;
  cabinClass: string;
  passengerType: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  passportNumberMasked: string | null;
  passportIssuingCountry: string | null;
  passportExpiry: string | null;
  email: string | null;
  phone: string | null;
  seatPreference: string | null;
  seatNumber: string | null;
  specialAssistance: string[];
  specialAssistanceNotes: string | null;
}

export default function AdminPassengersPage() {
  const { toast } = useApp();
  const [passengers, setPassengers] = useState<AdminPassengerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");

  const [editing, setEditing] = useState<AdminPassengerRow | null>(null);
  const [seatNumber, setSeatNumber] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialAssistance, setSpecialAssistance] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadPassengers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      const res = await fetch(`/api/admin/passengers${qs}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        setPassengers(d.passengers || []);
      }
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    loadPassengers();
  }, [loadPassengers]);

  const openEditor = (p: AdminPassengerRow) => {
    setEditing(p);
    setSeatNumber(p.seatNumber || "");
    setEmail(p.email || "");
    setPhone(p.phone || "");
    setSpecialAssistance(p.specialAssistance || []);
    setNotes(p.specialAssistanceNotes || "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/passengers/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seatNumber: seatNumber.trim().toUpperCase() || null,
          email: email.trim() || "",
          phone: phone.trim() || null,
          specialAssistance,
          specialAssistanceNotes: notes.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to update passenger");
      toast(`Updated passenger ${editing.firstName} ${editing.lastName}`, "success");
      setEditing(null);
      loadPassengers();
    } catch {
      toast("Update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Passenger Records"
      subtitle="Inspect protected passenger manifests, update seat assignments, and manage special assistance requests"
    >
      <div className="card-elevated mb-6 rounded-2xl p-4">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search passenger name, booking reference, nationality..."
            className="w-full rounded-xl border border-slate-200 py-2 pr-4 pl-10 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="card-elevated overflow-hidden rounded-2xl">
        {loading ? (
          <div className="flex py-16 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-cobalt-600" />
          </div>
        ) : passengers.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No passenger records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Passenger</th>
                  <th className="px-4 py-3.5">Booking Ref</th>
                  <th className="px-4 py-3.5">Nationality & DOB</th>
                  <th className="px-4 py-3.5">Passport (Masked)</th>
                  <th className="px-4 py-3.5">Seat</th>
                  <th className="px-4 py-3.5">Special Assistance</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {passengers.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-navy-900">
                        {p.firstName} {p.lastName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {p.passengerType} • Sex: {formatSexLabel(p.gender)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono font-bold text-navy-900">
                        {p.bookingReference}
                      </div>
                      <div className="mt-0.5">
                        <StatusBadge status={p.bookingStatus} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <div>{p.nationality}</div>
                      <div className="text-[11px] text-slate-500">
                        DOB: {p.dateOfBirth}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">
                      <div>{p.passportNumberMasked || "Not provided"}</div>
                      {p.passportExpiry && (
                        <div className="text-[10px] text-slate-400">
                          Exp: {p.passportExpiry}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-cobalt-700">
                      {p.seatNumber || "TBA"}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {p.specialAssistance.length > 0
                        ? p.specialAssistance.join(", ")
                        : "Standard"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditor(p)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-navy-900 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-cobalt-600" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Edit Passenger: {editing.firstName} {editing.lastName}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Seat Assignment
                  </label>
                  <input
                    type="text"
                    value={seatNumber}
                    onChange={(e) => setSeatNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. 12A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-navy-900">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-navy-900">
                  Special Assistance Requests
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SPECIAL_ASSISTANCE_OPTIONS.map((opt) => {
                    const active = specialAssistance.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setSpecialAssistance((prev) =>
                            prev.includes(opt)
                              ? prev.filter((x) => x !== opt)
                              : [...prev, opt]
                          )
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? "border-cobalt-600 bg-cobalt-50 text-cobalt-700"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-navy-900">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Passenger
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
