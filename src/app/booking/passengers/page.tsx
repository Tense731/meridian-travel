"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  FileText,
  Lock,
  Plane,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { BookingStepper } from "@/components/BookingStepper";
import { AirlineBadge } from "@/components/AirlineBadge";
import { useApp } from "@/context/AppContext";
import { COUNTRIES, SPECIAL_ASSISTANCE_OPTIONS } from "@/data/aviation";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatTimeShort,
} from "@/lib/format";
import type { PassengerInput, PassengerType, TravelDocument } from "@/types";

function buildInitialPassengers(
  adults: number,
  children: number,
  infants: number
): PassengerInput[] {
  const list: PassengerInput[] = [];
  const push = (passengerType: PassengerType) => {
    list.push({
      passengerType,
      firstName: "",
      lastName: "",
      dateOfBirth:
        passengerType === "ADULT"
          ? "1990-05-15"
          : passengerType === "CHILD"
            ? "2018-04-10"
            : "2025-08-01",
      gender: "MALE",
      nationality: "United States",
      passportNumber: "",
      passportIssuingCountry: "United States",
      passportExpiry: "2031-06-30",
      email: "",
      phone: "",
      seatPreference: "WINDOW",
      specialAssistance: [],
      specialAssistanceNotes: "",
    });
  };
  for (let i = 0; i < adults; i++) push("ADULT");
  for (let i = 0; i < children; i++) push("CHILD");
  for (let i = 0; i < infants; i++) push("INFANT");
  return list;
}

export default function PassengerInfoPage() {
  const router = useRouter();
  const { draft, setDraft, user, currency, toast } = useApp();

  const [passengers, setPassengers] = useState<PassengerInput[]>([]);
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [savedDocs, setSavedDocs] = useState<TravelDocument[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft) return;
    if (draft.passengers.length > 0) {
      setPassengers(draft.passengers);
    } else {
      setPassengers(
        buildInitialPassengers(
          draft.searchParams.adults,
          draft.searchParams.children,
          draft.searchParams.infants
        )
      );
    }
    setContactEmail(draft.contactEmail || user?.email || "");
    setContactPhone(draft.contactPhone || user?.phone || "");
  }, [draft, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/customer/documents")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.documents) setSavedDocs(d.documents);
      })
      .catch(() => {});
  }, [user]);

  if (!draft) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <Plane className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 font-display text-2xl font-bold text-navy-900">
          No Flight Selected Yet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please search and select an international flight before entering
          passenger details.
        </p>
        <Link
          href="/flights"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cobalt-600 px-6 py-3 text-sm font-bold text-white hover:bg-cobalt-700"
        >
          Search Flights
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const updatePassenger = (idx: number, patch: Partial<PassengerInput>) => {
    setPassengers((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    );
  };

  const toggleAssistance = (idx: number, item: string) => {
    setPassengers((prev) =>
      prev.map((p, i) => {
        if (i !== idx) return p;
        const curr = p.specialAssistance ?? [];
        const next = curr.includes(item)
          ? curr.filter((x) => x !== item)
          : [...curr, item];
        return { ...p, specialAssistance: next };
      })
    );
  };

  const applySavedDocument = async (paxIndex: number, docId: string) => {
    try {
      const res = await fetch(`/api/customer/documents/${docId}`);
      if (!res.ok) throw new Error("Unable to load document");
      const { document: doc } = await res.json();
      updatePassenger(paxIndex, {
        firstName: doc.holderFirstName,
        lastName: doc.holderLastName,
        passportNumber: doc.documentNumber,
        passportIssuingCountry: doc.issuingCountry,
        nationality: doc.nationality,
        passportExpiry: doc.expiryDate,
        dateOfBirth: doc.dateOfBirth || passengers[paxIndex].dateOfBirth,
        gender: doc.gender || passengers[paxIndex].gender,
      });
      toast(`Auto-filled passenger ${paxIndex + 1} from ${doc.label}`, "success");
    } catch {
      toast("Could not load saved travel document.", "error");
    }
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!contactEmail.includes("@")) {
      setError("Please enter a valid primary contact email address.");
      return;
    }
    if (contactPhone.trim().length < 6) {
      setError("Please enter a valid primary contact phone number.");
      return;
    }

    const travelDate = draft.offer.slices[0]?.departureAt?.slice(0, 10) || "";
    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i];
      if (!p.firstName.trim() || !p.lastName.trim()) {
        setError(`Passenger ${i + 1}: First and last name are required.`);
        return;
      }
      if (!p.dateOfBirth) {
        setError(`Passenger ${i + 1}: Date of birth is required.`);
        return;
      }
      if (!p.passportNumber?.trim() || p.passportNumber.trim().length < 5) {
        setError(
          `Passenger ${i + 1}: A valid international passport number is required.`
        );
        return;
      }
      if (p.passportExpiry && travelDate && p.passportExpiry <= travelDate) {
        setError(
          `Passenger ${i + 1}: Passport expiry date must be after the departure date (${travelDate}).`
        );
        return;
      }
    }

    setDraft({
      ...draft,
      passengers,
      contactEmail: contactEmail.trim(),
      contactPhone: contactPhone.trim(),
    });
    router.push("/booking/summary");
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <BookingStepper currentStep={2} />

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/flights"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-cobalt-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Flight Results
            </Link>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-navy-900 sm:text-3xl">
              Passenger Information
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Enter traveler details exactly as they appear on each
              passenger&apos;s government-issued passport.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
            <Lock className="h-4 w-4" />
            Passport numbers encrypted with AES-256-GCM
          </div>
        </div>

        <form
          onSubmit={handleContinue}
          className="grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          {/* Left Forms */}
          <div className="space-y-6 lg:col-span-8">
            {/* Primary Contact Details */}
            <section className="card-elevated rounded-2xl p-6">
              <h2 className="font-display text-lg font-bold text-navy-900">
                Primary Booking Contact
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Your booking reference, electronic itinerary PDF, and flight
                status updates will be linked to these contact details.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy-900">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="traveler@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy-900">
                    Mobile Phone (with country code) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+1 212 555 0194"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Passenger Forms */}
            {passengers.map((pax, idx) => (
              <section key={idx} className="card-elevated rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-white">
                      {idx + 1}
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-navy-900">
                        Passenger {idx + 1}
                      </h3>
                      <span className="inline-block rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[11px] font-bold text-cobalt-700">
                        {pax.passengerType}
                      </span>
                    </div>
                  </div>

                  {savedDocs.length > 0 && (
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-cobalt-600" />
                      <select
                        aria-label="Auto-fill from saved travel document"
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            applySavedDocument(idx, e.target.value);
                          }
                        }}
                        className="rounded-xl border border-cobalt-200 bg-cobalt-50 px-3 py-1.5 text-xs font-bold text-cobalt-700 focus:outline-none"
                      >
                        <option value="" disabled>
                          Auto-fill from saved passport...
                        </option>
                        {savedDocs.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {doc.label} ({doc.holderFirstName}{" "}
                            {doc.holderLastName})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Personal Identity */}
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      First & Middle Name (as on passport) *
                    </label>
                    <input
                      type="text"
                      required
                      value={pax.firstName}
                      onChange={(e) =>
                        updatePassenger(idx, { firstName: e.target.value })
                      }
                      placeholder="e.g. Alex"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      Last Name / Surname *
                    </label>
                    <input
                      type="text"
                      required
                      value={pax.lastName}
                      onChange={(e) =>
                        updatePassenger(idx, { lastName: e.target.value })
                      }
                      placeholder="e.g. Morgan"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      Date of Birth *
                    </label>
                    <input
                      type="date"
                      required
                      value={pax.dateOfBirth}
                      onChange={(e) =>
                        updatePassenger(idx, { dateOfBirth: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      Sex (as on passport) *
                    </label>
                    <select
                      required
                      value={pax.gender}
                      onChange={(e) =>
                        updatePassenger(idx, {
                          gender: e.target.value as PassengerInput["gender"],
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="NON_BINARY">Non-Binary (X)</option>
                      <option value="UNDISCLOSED">Undisclosed</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      Nationality *
                    </label>
                    <select
                      value={pax.nationality}
                      onChange={(e) =>
                        updatePassenger(idx, { nationality: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-navy-900">
                      Seat Preference
                    </label>
                    <select
                      value={pax.seatPreference || "NONE"}
                      onChange={(e) =>
                        updatePassenger(idx, {
                          seatPreference: e.target
                            .value as PassengerInput["seatPreference"],
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    >
                      <option value="WINDOW">Window Seat</option>
                      <option value="AISLE">Aisle Seat</option>
                      <option value="EXTRA_LEGROOM">Extra Legroom Request</option>
                      <option value="NONE">No Preference</option>
                    </select>
                  </div>
                </div>

                {/* Passport Information */}
                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-navy-900 uppercase">
                    <FileText className="h-4 w-4 text-cobalt-600" />
                    International Passport Information
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Passport Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={pax.passportNumber || ""}
                        onChange={(e) =>
                          updatePassenger(idx, {
                            passportNumber: e.target.value.toUpperCase(),
                          })
                        }
                        placeholder="e.g. A09482716"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Issuing Country *
                      </label>
                      <select
                        value={pax.passportIssuingCountry || pax.nationality}
                        onChange={(e) =>
                          updatePassenger(idx, {
                            passportIssuingCountry: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                      >
                        {COUNTRIES.map((c) => (
                          <option key={c.code} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Expiry Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={pax.passportExpiry || ""}
                        onChange={(e) =>
                          updatePassenger(idx, {
                            passportExpiry: e.target.value,
                          })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Passenger Contact (optional per traveler) */}
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Passenger Email (optional)
                    </label>
                    <input
                      type="email"
                      value={pax.email || ""}
                      onChange={(e) =>
                        updatePassenger(idx, { email: e.target.value })
                      }
                      placeholder="Optional direct traveler email"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Passenger Phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={pax.phone || ""}
                      onChange={(e) =>
                        updatePassenger(idx, { phone: e.target.value })
                      }
                      placeholder="Optional direct mobile"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-navy-900 focus:border-cobalt-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Special Assistance */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-wider text-slate-600 uppercase">
                    <UserCheck className="h-4 w-4 text-cobalt-600" />
                    Special Assistance & Meal Requests
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {SPECIAL_ASSISTANCE_OPTIONS.map((opt) => {
                      const active = (pax.specialAssistance ?? []).includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleAssistance(idx, opt)}
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                            active
                              ? "border-cobalt-600 bg-cobalt-50 text-cobalt-700"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={pax.specialAssistanceNotes || ""}
                    onChange={(e) =>
                      updatePassenger(idx, {
                        specialAssistanceNotes: e.target.value,
                      })
                    }
                    placeholder="Additional medical, mobility, or dietary notes (optional)"
                    className="mt-3 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-navy-900 focus:border-cobalt-600 focus:outline-none"
                  />
                </div>
              </section>
            ))}

            {error && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
                <AlertCircle className="h-5 w-5 shrink-0" />
                {error}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-cobalt-600 px-8 py-3.5 text-sm font-bold text-white shadow-md shadow-cobalt-600/25 transition hover:bg-cobalt-700"
              >
                Continue to Booking Summary
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Sticky Itinerary Sidebar */}
          <aside className="lg:col-span-4">
            <div className="card-elevated sticky top-24 rounded-2xl p-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="font-display text-base font-bold text-navy-900">
                  Selected Itinerary
                </h2>
                <span className="rounded-full bg-cobalt-50 px-2.5 py-0.5 text-[11px] font-bold text-cobalt-700">
                  {formatCabinLabel(draft.offer.cabinClass)}
                </span>
              </div>

              <div className="mt-4 space-y-4">
                {draft.offer.slices.map((slice) => (
                  <div
                    key={slice.sliceIndex}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
                      <span>{slice.label}</span>
                      <span>{formatDateReadable(slice.departureAt)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AirlineBadge
                          code={slice.segments[0].airlineCode}
                          size="sm"
                        />
                        <div>
                          <div className="font-mono text-sm font-extrabold text-navy-900">
                            {slice.origin} → {slice.destination}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatTimeShort(slice.departureAt)} –{" "}
                            {formatTimeShort(slice.arrivalAt)} •{" "}
                            {slice.stops === 0
                              ? "Nonstop"
                              : `${slice.stops} stop`}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
                <Briefcase className="h-4 w-4 text-cobalt-600" />
                {draft.offer.baggage.summary}
              </div>

              <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Base Fare ({passengers.length} pax)</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrency(draft.offer.pricing.baseFareTotal, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes & Airport Fees</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrency(
                      draft.offer.pricing.taxesAndFeesTotal,
                      currency
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Service Fee</span>
                  <span className="font-mono font-semibold text-navy-900">
                    {formatCurrency(
                      draft.offer.pricing.serviceFeeTotal,
                      currency
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-extrabold text-navy-900">
                  <span>Total</span>
                  <span className="font-mono text-cobalt-700">
                    {formatCurrency(draft.offer.pricing.grandTotal, currency)}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </form>
      </div>
    </div>
  );
}
