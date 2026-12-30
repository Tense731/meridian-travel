"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Download,
  FileText,
  History,
  Loader2,
  Lock,
  Plane,
  Plus,
  QrCode,
  Radar,
  Save,
  ShieldCheck,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import { AirlineBadge } from "@/components/AirlineBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/context/AppContext";
import { AIRPORTS, COUNTRIES, CURRENCIES } from "@/data/aviation";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatTimeShort,
  getTodayIsoDate,
} from "@/lib/format";
import type { BookingRecord, CabinClass, TravelDocument } from "@/types";

type DashTab = "upcoming" | "past" | "tracking" | "profile" | "documents";

export default function CustomerDashboardPage() {
  const { user, authLoading, refreshUser, currency, toast } = useApp();
  const [activeTab, setActiveTab] = useState<DashTab>("upcoming");
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [documents, setDocuments] = useState<TravelDocument[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Profile form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [preferredCurrency, setPreferredCurrency] = useState("USD");
  const [preferredCabin, setPreferredCabin] = useState<CabinClass>("ECONOMY");
  const [homeAirport, setHomeAirport] = useState("");
  const [nationality, setNationality] = useState("United States");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // New travel document form state
  const [docFormOpen, setDocFormOpen] = useState(false);
  const [docLabel, setDocLabel] = useState("International Passport");
  const [docType, setDocType] = useState<
    "PASSPORT" | "NATIONAL_ID" | "VISA" | "KNOWN_TRAVELER"
  >("PASSPORT");
  const [docFirstName, setDocFirstName] = useState("");
  const [docLastName, setDocLastName] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [docIssuingCountry, setDocIssuingCountry] = useState("United States");
  const [docNationality, setDocNationality] = useState("United States");
  const [docExpiry, setDocExpiry] = useState("2032-06-30");
  const [savingDoc, setSavingDoc] = useState(false);

  const loadCustomerData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [bRes, dRes] = await Promise.all([
        fetch("/api/bookings", { cache: "no-store" }),
        fetch("/api/customer/documents", { cache: "no-store" }),
      ]);
      if (bRes.ok) {
        const bd = await bRes.json();
        setBookings(bd.bookings || []);
      }
      if (dRes.ok) {
        const dd = await dRes.json();
        setDocuments(dd.documents || []);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setPhone(user.phone || "");
    setPreferredCurrency(user.preferredCurrency || "USD");
    setPreferredCabin(user.preferredCabin || "ECONOMY");
    setHomeAirport(user.homeAirport || "");
    setNationality(user.nationality || "United States");
    setDateOfBirth(user.dateOfBirth || "");
    const parts = user.fullName.split(" ");
    setDocFirstName(parts[0] || "");
    setDocLastName(parts.slice(1).join(" ") || "");
    loadCustomerData();
  }, [user, loadCustomerData]);

  const today = getTodayIsoDate();

  const { upcomingBookings, pastBookings } = useMemo(() => {
    const up: BookingRecord[] = [];
    const past: BookingRecord[] = [];
    for (const b of bookings) {
      const firstDate = b.slices[0]?.departureAt?.slice(0, 10) || "";
      if (
        b.status === "CANCELLED" ||
        b.status === "REFUNDED" ||
        (firstDate && firstDate < today)
      ) {
        past.push(b);
      } else {
        up.push(b);
      }
    }
    return { upcomingBookings: up, pastBookings: past };
  }, [bookings, today]);

  const handleCancelBooking = async (booking: BookingRecord) => {
    if (
      !window.confirm(
        `Cancel booking ${booking.bookingReference}? This will update your reservation immediately.`
      )
    ) {
      return;
    }
    const res = await fetch(
      `/api/bookings/${encodeURIComponent(booking.bookingReference)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      }
    );
    if (res.ok) {
      toast(`Booking ${booking.bookingReference} cancelled.`, "info");
      loadCustomerData();
    } else {
      const err = await res.json().catch(() => ({}));
      toast(err.error || "Unable to cancel booking.", "error");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          preferredCurrency,
          preferredCabin,
          homeAirport: homeAirport || null,
          nationality,
          dateOfBirth: dateOfBirth || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      await refreshUser();
      toast("Traveler profile updated.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDoc(true);
    try {
      const res = await fetch("/api/customer/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: docLabel,
          documentType: docType,
          holderFirstName: docFirstName,
          holderLastName: docLastName,
          documentNumber: docNumber,
          issuingCountry: docIssuingCountry,
          nationality: docNationality,
          dateOfBirth: dateOfBirth || null,
          expiryDate: docExpiry,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save document");
      setDocuments(data.documents || []);
      setDocNumber("");
      setDocFormOpen(false);
      toast("Travel document encrypted and saved.", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSavingDoc(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    const res = await fetch(`/api/customer/documents/${id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast("Travel document removed.", "info");
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="card-elevated rounded-3xl p-10">
          <Lock className="mx-auto h-12 w-12 text-cobalt-600" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-navy-900">
            Sign in to Your Traveler Portal
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            View upcoming trips, download QR-verified PDF tickets, track your
            flights, and manage encrypted travel documents.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/auth/login"
              className="rounded-xl bg-cobalt-600 px-6 py-3 text-sm font-bold text-white hover:bg-cobalt-700"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="rounded-xl border border-slate-200 px-6 py-3 text-sm font-bold text-navy-900 hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const renderBookingCard = (b: BookingRecord, allowCancel: boolean) => (
    <article
      key={b.id}
      className="card-elevated overflow-hidden rounded-2xl transition hover:border-cobalt-200"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-base font-extrabold text-navy-900">
            {b.bookingReference}
          </span>
          <span className="font-mono text-xs font-bold text-cobalt-700">
            {b.ticketNumber}
          </span>
          <StatusBadge status={b.status} />
        </div>
        <div className="font-mono text-sm font-extrabold text-cobalt-700">
          {formatCurrency(b.grandTotal, currency)}
        </div>
      </div>

      <div className="p-5">
        <div className="space-y-3">
          {b.slices.map((slice) => {
            const seg = slice.segments[0];
            const last = slice.segments[slice.segments.length - 1];
            return (
              <div
                key={slice.sliceIndex}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 bg-white p-3.5"
              >
                <div className="flex items-center gap-3">
                  <AirlineBadge code={seg.airlineCode} size="sm" />
                  <div>
                    <div className="text-sm font-bold text-navy-900">
                      {slice.origin} → {slice.destination}{" "}
                      <span className="font-mono text-xs text-cobalt-700">
                        ({slice.segments.map((s) => s.flightNumber).join(" / ")})
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {slice.label} • {formatDateReadable(slice.departureAt)} •{" "}
                      {formatTimeShort(slice.departureAt)} –{" "}
                      {formatTimeShort(last.arrivalAt)}
                    </div>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                  {formatCabinLabel(b.cabinClass)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs">
          <div className="text-slate-600">
            <strong>Passengers:</strong>{" "}
            {b.passengers
              .map(
                (p) =>
                  `${p.firstName} ${p.lastName}${
                    p.seatNumber ? ` (${p.seatNumber})` : ""
                  }`
              )
              .join(", ")}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/bookings/${encodeURIComponent(b.bookingReference)}/ticket?token=${encodeURIComponent(b.verificationToken)}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cobalt-600 px-3.5 py-2 font-bold text-white hover:bg-cobalt-700"
            >
              <Download className="h-3.5 w-3.5" />
              PDF Ticket
            </a>
            <Link
              href={`/booking/confirmation/${encodeURIComponent(b.bookingReference)}?token=${encodeURIComponent(b.verificationToken)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 font-bold text-navy-900 hover:bg-slate-50"
            >
              <QrCode className="h-3.5 w-3.5 text-cobalt-600" />
              Details
            </Link>
            <Link
              href={`/track?bookingRef=${encodeURIComponent(b.bookingReference)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 font-bold text-navy-900 hover:bg-slate-50"
            >
              <Radar className="h-3.5 w-3.5 text-cobalt-600" />
              Track
            </Link>
            {allowCancel &&
              b.status !== "CANCELLED" &&
              b.status !== "REFUNDED" && (
                <button
                  type="button"
                  onClick={() => handleCancelBooking(b)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel
                </button>
              )}
          </div>
        </div>
      </div>
    </article>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Customer Header */}
      <section className="bg-navy-900 py-10 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cobalt-600 font-display text-xl font-extrabold text-white">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-xs font-bold tracking-widest text-blue-200 uppercase">
                  Meridian Traveler Dashboard
                </div>
                <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                  Welcome, {user.fullName}
                </h1>
                <p className="text-xs text-slate-300">
                  {user.email} • Preferred Cabin:{" "}
                  {formatCabinLabel(user.preferredCabin)}
                  {user.homeAirport ? ` • Home Hub: ${user.homeAirport}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/flights"
                className="inline-flex items-center gap-2 rounded-xl bg-cobalt-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-cobalt-500"
              >
                <Plane className="h-4 w-4" />
                Book New Flight
              </Link>
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </Link>
              )}
            </div>
          </div>

          {/* KPI Strip */}
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Upcoming Trips", value: upcomingBookings.length },
              { label: "Past / Archived", value: pastBookings.length },
              { label: "Saved Documents", value: documents.length },
              { label: "Total Bookings", value: bookings.length },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 backdrop-blur-xs"
              >
                <div className="text-[11px] font-semibold text-blue-200">
                  {kpi.label}
                </div>
                <div className="mt-1 font-mono text-2xl font-extrabold text-white">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {/* Tabs */}
        <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            {
              id: "upcoming" as DashTab,
              label: `Upcoming Trips (${upcomingBookings.length})`,
              icon: Calendar,
            },
            {
              id: "past" as DashTab,
              label: `Past Bookings (${pastBookings.length})`,
              icon: History,
            },
            { id: "tracking" as DashTab, label: "Flight Tracking", icon: Radar },
            { id: "profile" as DashTab, label: "Profile", icon: User },
            {
              id: "documents" as DashTab,
              label: `Travel Documents (${documents.length})`,
              icon: FileText,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === tab.id
                  ? "bg-navy-900 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {loadingData ? (
          <div className="flex py-16 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-cobalt-600" />
          </div>
        ) : (
          <>
            {/* UPCOMING TRIPS */}
            {activeTab === "upcoming" && (
              <div className="space-y-4">
                {upcomingBookings.length === 0 ? (
                  <div className="card-elevated rounded-2xl p-12 text-center">
                    <Plane className="mx-auto h-10 w-10 text-slate-300" />
                    <h2 className="mt-3 font-display text-lg font-bold text-navy-900">
                      No Upcoming Trips Yet
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Search international routes to book your next flight.
                    </p>
                    <Link
                      href="/flights"
                      className="mt-5 inline-flex rounded-xl bg-cobalt-600 px-5 py-2.5 text-xs font-bold text-white"
                    >
                      Search Flights
                    </Link>
                  </div>
                ) : (
                  upcomingBookings.map((b) => renderBookingCard(b, true))
                )}
              </div>
            )}

            {/* PAST BOOKINGS */}
            {activeTab === "past" && (
              <div className="space-y-4">
                {pastBookings.length === 0 ? (
                  <div className="card-elevated rounded-2xl p-12 text-center text-sm text-slate-500">
                    No past or cancelled bookings on file.
                  </div>
                ) : (
                  pastBookings.map((b) => renderBookingCard(b, false))
                )}
              </div>
            )}

            {/* FLIGHT TRACKING SHORTCUTS */}
            {activeTab === "tracking" && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {bookings.flatMap((b) =>
                  b.slices.flatMap((slice) =>
                    slice.segments.map((seg) => (
                      <div
                        key={`${b.id}-${seg.segmentId}`}
                        className="card-elevated flex items-center justify-between gap-4 rounded-2xl p-5"
                      >
                        <div className="flex items-center gap-3.5">
                          <AirlineBadge code={seg.airlineCode} size="md" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-base font-extrabold text-navy-900">
                                {seg.flightNumber}
                              </span>
                              <span className="text-xs font-semibold text-slate-500">
                                ({b.bookingReference})
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-slate-700">
                              {seg.origin} → {seg.destination} •{" "}
                              {formatDateReadable(seg.departureAt)}
                            </div>
                          </div>
                        </div>
                        <Link
                          href={`/track?bookingRef=${encodeURIComponent(b.bookingReference)}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-bold text-white hover:bg-cobalt-600"
                        >
                          <Radar className="h-3.5 w-3.5" />
                          Open Tracker
                        </Link>
                      </div>
                    ))
                  )
                )}
              </div>
            )}

            {/* PROFILE MANAGEMENT */}
            {activeTab === "profile" && (
              <form
                onSubmit={handleSaveProfile}
                className="card-elevated max-w-3xl rounded-2xl p-6 sm:p-8"
              >
                <h2 className="font-display text-xl font-bold text-navy-900">
                  Traveler Profile & Preferences
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Keep your contact details and preferences current for faster
                  international checkout.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Email (Account ID)
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user.email}
                      className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Mobile Phone
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Nationality
                    </label>
                    <select
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900"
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
                      Home Airport Hub
                    </label>
                    <select
                      value={homeAirport}
                      onChange={(e) => setHomeAirport(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900"
                    >
                      <option value="">Select hub...</option>
                      {AIRPORTS.map((a) => (
                        <option key={a.iata} value={a.iata}>
                          {a.iata} — {a.city}, {a.country}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Preferred Cabin
                    </label>
                    <select
                      value={preferredCabin}
                      onChange={(e) =>
                        setPreferredCabin(e.target.value as CabinClass)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900"
                    >
                      <option value="ECONOMY">Economy</option>
                      <option value="PREMIUM_ECONOMY">Premium Economy</option>
                      <option value="BUSINESS">Business Class</option>
                      <option value="FIRST">First Class</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-navy-900">
                      Preferred Currency
                    </label>
                    <select
                      value={preferredCurrency}
                      onChange={(e) => setPreferredCurrency(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900"
                    >
                      {Object.keys(CURRENCIES).map((c) => (
                        <option key={c} value={c}>
                          {c} — {CURRENCIES[c].name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cobalt-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-cobalt-700 disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Save Profile
                  </button>
                </div>
              </form>
            )}

            {/* TRAVEL DOCUMENTS MANAGEMENT */}
            {activeTab === "documents" && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-navy-900">
                      Encrypted Travel Documents
                    </h2>
                    <p className="text-xs text-slate-500">
                      Document numbers are encrypted with AES-256-GCM at rest
                      and can auto-fill passenger details at checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDocFormOpen((p) => !p)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cobalt-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add Travel Document
                  </button>
                </div>

                {docFormOpen && (
                  <form
                    onSubmit={handleAddDocument}
                    className="card-elevated rounded-2xl p-6"
                  >
                    <h3 className="font-display text-base font-bold text-navy-900">
                      New Passport or Travel ID
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Label *
                        </label>
                        <input
                          type="text"
                          required
                          value={docLabel}
                          onChange={(e) => setDocLabel(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Document Type
                        </label>
                        <select
                          value={docType}
                          onChange={(e) =>
                            setDocType(
                              e.target.value as TravelDocument["documentType"]
                            )
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <option value="PASSPORT">Passport</option>
                          <option value="NATIONAL_ID">National ID</option>
                          <option value="VISA">Visa</option>
                          <option value="KNOWN_TRAVELER">
                            Known Traveler Number
                          </option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Document Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={docNumber}
                          onChange={(e) =>
                            setDocNumber(e.target.value.toUpperCase())
                          }
                          placeholder="e.g. P93847261"
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Holder First Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={docFirstName}
                          onChange={(e) => setDocFirstName(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Holder Last Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={docLastName}
                          onChange={(e) => setDocLastName(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Expiry Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={docExpiry}
                          onChange={(e) => setDocExpiry(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-navy-900">
                          Issuing Country
                        </label>
                        <select
                          value={docIssuingCountry}
                          onChange={(e) => setDocIssuingCountry(e.target.value)}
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
                          Nationality
                        </label>
                        <select
                          value={docNationality}
                          onChange={(e) => setDocNationality(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          {COUNTRIES.map((c) => (
                            <option key={c.code} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-4 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setDocFormOpen(false)}
                        className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingDoc}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-cobalt-600 px-5 py-2 text-xs font-bold text-white"
                      >
                        {savingDoc ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        Encrypt & Save
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {documents.map((doc) => {
                    const expSoon =
                      new Date(doc.expiryDate).getTime() - Date.now() <
                      180 * 86400_000;
                    return (
                      <div
                        key={doc.id}
                        className="card-elevated flex items-start justify-between gap-4 rounded-2xl p-5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[10px] font-bold text-cobalt-700">
                              {doc.documentType}
                            </span>
                            <span className="text-sm font-bold text-navy-900">
                              {doc.label}
                            </span>
                          </div>
                          <div className="mt-2 text-sm font-semibold text-slate-800">
                            {doc.holderFirstName} {doc.holderLastName}
                          </div>
                          <div className="mt-1 font-mono text-xs text-slate-600">
                            No: {doc.documentNumberMasked} •{" "}
                            {doc.issuingCountry}
                          </div>
                          <div className="mt-1.5 flex items-center gap-2 text-xs">
                            <span className="text-slate-500">
                              Expires: {formatDateReadable(doc.expiryDate)}
                            </span>
                            {expSoon && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                <AlertTriangle className="h-3 w-3" />
                                Renew soon
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(doc.id)}
                          aria-label={`Delete ${doc.label}`}
                          className="cursor-pointer rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
