"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  FileCheck2,
  Globe2,
  Plane,
  QrCode,
  Radar,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { FlightSearchForm } from "@/components/FlightSearchForm";
import { AirlineBadge } from "@/components/AirlineBadge";
import {
  AIRLINES,
  POPULAR_DESTINATIONS,
  TRAVEL_OFFERS,
} from "@/data/aviation";
import { useApp } from "@/context/AppContext";
import {
  addDaysToIsoDate,
  formatCabinLabel,
  formatCurrency,
  formatDateShort,
  getTodayIsoDate,
} from "@/lib/format";

export default function HomePage() {
  const { currency } = useApp();
  const sampleDep = addDaysToIsoDate(getTodayIsoDate(), 10);
  const sampleRet = addDaysToIsoDate(getTodayIsoDate(), 17);

  return (
    <div className="bg-slate-50">
      {/* HERO SECTION */}
      <section className="relative overflow-visible bg-navy-900">
        {/* Background Aerial Photo */}
        <div className="absolute inset-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-banner.jpg"
            alt="International widebody aircraft cruising above twilight clouds"
            className="h-full w-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-900/75 to-navy-900/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-transparent to-navy-950/40" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-9 pb-24 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20 lg:pb-32">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-blue-100 backdrop-blur-md sm:px-3.5 sm:text-xs">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-300" />
              Global Flights • Instant QR E-Itineraries • Live Flight Tracking
            </div>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:mt-5 sm:text-5xl lg:text-6xl">
              Fly internationally with{" "}
              <span className="bg-gradient-to-r from-blue-200 to-sky-400 bg-clip-text text-transparent">
                clarity and precision.
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:mt-4 sm:text-lg">
              Compare global airline itineraries across one-way, round-trip, and
              multi-city routes. Download QR-verified PDF travel documents and
              track every segment on one unified international travel platform.
            </p>
          </div>
        </div>
      </section>

      {/* FLOATING FLIGHT SEARCH MODULE */}
      <section className="relative z-20 mx-auto -mt-20 max-w-7xl px-4 sm:px-6 lg:px-8">
        <FlightSearchForm />

        {/* Quick Utility Strip */}
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Link
            href="/manage-booking"
            className="card-elevated card-elevated-hover flex items-center justify-between rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-600">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-navy-900">
                  Manage Booking
                </div>
                <div className="text-xs text-slate-500">
                  Retrieve itinerary & download PDF ticket
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/track"
            className="card-elevated card-elevated-hover flex items-center justify-between rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-600">
                <Radar className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-navy-900">
                  Flight Tracker
                </div>
                <div className="text-xs text-slate-500">
                  Status, gates, delays & route map
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/verify/mrd_verify_demo_7k4p9q_transatlantic"
            className="card-elevated card-elevated-hover flex items-center justify-between rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt-600">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-navy-900">
                  Verify Electronic Ticket
                </div>
                <div className="text-xs text-slate-500">
                  Inspect live QR verification record
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>
        </div>
      </section>

      {/* POPULAR INTERNATIONAL DESTINATIONS */}
      <section
        id="destinations"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold tracking-widest text-cobalt-600 uppercase">
              Curated Global Hubs
            </span>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-navy-900">
              Popular International Destinations
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Direct long-haul and connecting routes across Europe, Asia, North
              America, and the Middle East.
            </p>
          </div>
          <Link
            href="/flights"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-cobalt-600 hover:text-cobalt-700"
          >
            Explore all routes
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR_DESTINATIONS.map((dest) => (
            <Link
              key={dest.id}
              href={`/flights?tripType=round-trip&origin=${dest.originSuggestion}&destination=${dest.airportCode}&departureDate=${sampleDep}&returnDate=${sampleRet}&adults=1&cabinClass=ECONOMY&currency=${currency}`}
              className="group card-elevated card-elevated-hover overflow-hidden rounded-2xl"
            >
              <div className="relative h-52 overflow-hidden bg-navy-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dest.image}
                  alt={`${dest.city}, ${dest.country}`}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-navy-950/15 to-transparent" />
                <div className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-navy-900 backdrop-blur-sm">
                  {dest.category}
                </div>
                <div className="absolute top-3 right-3 rounded-lg bg-navy-900/90 px-2 py-1 font-mono text-xs font-bold text-white">
                  {dest.airportCode}
                </div>
                <div className="absolute right-4 bottom-3 left-4 flex items-end justify-between text-white">
                  <div>
                    <h3 className="font-display text-xl font-bold">
                      {dest.city}
                    </h3>
                    <p className="text-xs text-blue-100">{dest.country}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] tracking-wider text-blue-200 uppercase">
                      From
                    </div>
                    <div className="font-mono text-lg font-extrabold">
                      {formatCurrency(dest.startingPriceUsd, currency)}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3.5 text-xs">
                <span className="font-medium text-slate-600">
                  {dest.tagline}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-cobalt-600">
                  <Clock className="h-3.5 w-3.5" />
                  {dest.flightTimeSample}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED INTERNATIONAL AIRLINES */}
      <section className="border-y border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold tracking-widest text-cobalt-600 uppercase">
              Global Carrier Network
            </span>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-navy-900">
              Featured International Airlines
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
              Search scheduled services across flagship full-service carriers
              from Star Alliance, oneworld, SkyTeam, and leading independent
              international airlines.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {AIRLINES.filter((a) => a.featured).map((airline) => (
              <Link
                key={airline.code}
                href={`/flights?tripType=round-trip&origin=${airline.hub === "LHR" ? "JFK" : "LHR"}&destination=${airline.hub === "LHR" ? "LHR" : airline.hub}&departureDate=${sampleDep}&returnDate=${sampleRet}&adults=1&cabinClass=ECONOMY&airline=${airline.code}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition hover:border-cobalt-300 hover:bg-white hover:shadow-md"
              >
                <AirlineBadge code={airline.code} size="lg" />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-navy-900 group-hover:text-cobalt-600">
                    {airline.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {airline.alliance} • Hub {airline.hub}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* TRAVEL OFFERS SECTION */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold tracking-widest text-cobalt-600 uppercase">
              Featured Seasonal Fares
            </span>
            <h2 className="mt-1 font-display text-3xl font-extrabold text-navy-900">
              International Travel Offers
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Representative preview fares across flagship corridors. Select an
              offer to check schedules and complete fare breakdowns.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
          {TRAVEL_OFFERS.map((offer) => (
            <div
              key={offer.id}
              className="card-elevated card-elevated-hover flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center rounded-full bg-cobalt-50 px-3 py-1 text-xs font-bold text-cobalt-700">
                    {offer.badge}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    Save {offer.discountPercent}%
                  </span>
                </div>

                <div className="mt-4 flex items-start gap-3.5">
                  <AirlineBadge code={offer.airlineCode} size="md" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy-900">
                      {offer.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {offer.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-navy-900">
                      {offer.origin} → {offer.destination}
                    </span>
                    <span>•</span>
                    <span>{formatCabinLabel(offer.cabinClass)}</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-mono text-2xl font-extrabold text-navy-900">
                      {formatCurrency(offer.previewPriceUsd, currency)}
                    </span>
                    <span className="font-mono text-xs text-slate-400 line-through">
                      {formatCurrency(offer.originalPriceUsd, currency)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Preview offer valid through {formatDateShort(offer.validUntil)}
                  </div>
                </div>

                <Link
                  href={`/flights?tripType=round-trip&origin=${offer.origin}&destination=${offer.destination}&departureDate=${sampleDep}&returnDate=${sampleRet}&adults=1&cabinClass=${offer.cabinClass}&currency=${currency}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-cobalt-600"
                >
                  Explore Fare
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* WHY MERIDIAN / ARCHITECTURE HIGHLIGHTS */}
      <section className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Plane,
                title: "Global Multi-Carrier Search",
                desc: "Compare international one-way, round-trip, and multi-city schedules across flagship global carriers with transparent fare breakdowns and cabin filters.",
              },
              {
                icon: FileCheck2,
                title: "QR-Verified PDF Digital Tickets",
                desc: "Every reservation automatically generates a unique booking reference, ticket number, downloadable PDF itinerary, and instant QR verification page.",
              },
              {
                icon: ShieldCheck,
                title: "Interactive Live Map Tracking",
                desc: "Follow every booked flight across an interactive OpenStreetMap globe with real-time progress, altitude, speed, ETA, and gate status updates.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900 text-white">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-navy-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl bg-navy-900 px-6 py-7 text-white sm:flex-row sm:px-8">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cobalt-600">
                <Globe2 className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">
                  Manage trips, passports, and flight alerts in one portal
                </h3>
                <p className="text-sm text-blue-200">
                  Sign in as a traveler or explore the operations admin console
                  to manage bookings, passengers, and flight tracking.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Link
                href="/auth/login"
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-navy-900 transition hover:bg-blue-50"
              >
                Sign In
              </Link>
              <Link
                href="/flights"
                className="rounded-xl bg-cobalt-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-cobalt-500"
              >
                Search Flights
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
