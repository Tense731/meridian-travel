"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Mail, Phone, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="no-print border-t border-navy-800 bg-navy-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div>
            <BrandLogo variant="light" size="md" showTagline />
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Global flight discovery, transparent multi-carrier itineraries,
              QR-verified electronic receipts, and operational flight tracking
              built for modern international travelers.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-blue-400/20 bg-navy-800 px-3 py-1 text-xs font-medium text-blue-200">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
              AES-256 Protected Passenger Records
            </div>
          </div>

          {/* Traveler Tools */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase">
              Traveler Services
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/flights" className="transition hover:text-white">
                  Search International Flights
                </Link>
              </li>
              <li>
                <Link href="/track" className="transition hover:text-white">
                  Live Flight Status & Tracker
                </Link>
              </li>
              <li>
                <Link
                  href="/manage-booking"
                  className="transition hover:text-white"
                >
                  Manage Booking & E-Tickets
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-white">
                  Customer Trip Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Popular Routes */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase">
              Flagship Corridors
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  href="/flights?origin=JFK&destination=LHR&tripType=round-trip"
                  className="transition hover:text-white"
                >
                  New York (JFK) ↔ London (LHR)
                </Link>
              </li>
              <li>
                <Link
                  href="/flights?origin=LOS&destination=LHR&tripType=round-trip"
                  className="transition hover:text-white"
                >
                  Lagos (LOS) ↔ London (LHR)
                </Link>
              </li>
              <li>
                <Link
                  href="/flights?origin=LHR&destination=DXB&tripType=round-trip"
                  className="transition hover:text-white"
                >
                  London (LHR) ↔ Dubai (DXB)
                </Link>
              </li>
              <li>
                <Link
                  href="/flights?origin=LHR&destination=HND&tripType=round-trip"
                  className="transition hover:text-white"
                >
                  London (LHR) ↔ Tokyo (HND)
                </Link>
              </li>
            </ul>
          </div>

          {/* Operations & Support */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase">
              Global Desk &amp; Platform
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-blue-400" />
                <a
                  href="tel:+447908160906"
                  className="transition hover:text-white"
                >
                  24/7 Support: +44 7908 160906
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-blue-400" />
                <a
                  href="mailto:meridianair@support.com"
                  className="break-all transition hover:text-white"
                >
                  meridianair@support.com
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-400" />
                <span>London • New York • Dubai • Singapore</span>
              </li>
              <li className="pt-2">
                <Link
                  href="/admin"
                  className="text-xs font-semibold text-blue-300 underline-offset-4 hover:text-white hover:underline"
                >
                  Admin Operations Console →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} Meridian Travel. All rights reserved.
            International flight reservations, digital itineraries &amp; global
            flight tracking.
          </p>
        </div>
      </div>
    </footer>
  );
}
