"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Plane,
  Radar,
  ShieldCheck,
  Ticket,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useApp } from "@/context/AppContext";
import { CURRENCIES } from "@/data/aviation";

const NAV_LINKS = [
  { href: "/flights", label: "Flights", icon: Plane },
  { href: "/track", label: "Flight Tracker", icon: Radar },
  { href: "/manage-booking", label: "Manage Booking", icon: Ticket },
  { href: "/#destinations", label: "Destinations", icon: Globe },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, currency, setCurrency } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // Admin portal renders its own dedicated operations chrome
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="focus:outline-none">
            <BrandLogo variant="dark" size="md" />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => {
              const active =
                item.href !== "/#destinations" &&
                pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                    active
                      ? "bg-cobalt-50 text-cobalt-600"
                      : "text-slate-700 hover:bg-slate-100 hover:text-navy-900"
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="hidden items-center gap-3 lg:flex">
          {/* Currency Picker */}
          <div className="relative flex items-center">
            <select
              aria-label="Select currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-navy-900 transition hover:border-cobalt-400 focus:border-cobalt-600 focus:outline-none"
            >
              {Object.keys(CURRENCIES).map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code].symbol.trim()})
                </option>
              ))}
            </select>
          </div>

          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((p) => !p)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-navy-900 shadow-xs transition hover:border-cobalt-300 hover:bg-slate-50"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[130px] truncate">{user.fullName}</span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {accountOpen && (
                <div
                  onMouseLeave={() => setAccountOpen(false)}
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl"
                >
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <div className="truncate text-sm font-bold text-navy-900">
                      {user.fullName}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {user.email}
                    </div>
                    <span className="mt-1 inline-block rounded-full bg-cobalt-50 px-2 py-0.5 text-[10px] font-bold tracking-wider text-cobalt-700 uppercase">
                      {user.role}
                    </span>
                  </div>

                  <Link
                    href="/dashboard"
                    onClick={() => setAccountOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-navy-900"
                  >
                    <LayoutDashboard className="h-4 w-4 text-cobalt-600" />
                    My Trips & Dashboard
                  </Link>

                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-navy-900"
                    >
                      <ShieldCheck className="h-4 w-4 text-cobalt-600" />
                      Admin Operations Console
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={async () => {
                      setAccountOpen(false);
                      await logout();
                      router.push("/");
                    }}
                    className="flex w-full items-center gap-2.5 border-t border-slate-100 px-4 py-2.5 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-navy-900 transition hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="rounded-xl bg-cobalt-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-cobalt-700"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((p) => !p)}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-navy-900 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-100"
              >
                <item.icon className="h-4 w-4 text-cobalt-600" />
                {item.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <select
              aria-label="Select currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-navy-900"
            >
              {Object.keys(CURRENCIES).map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt-50 px-3 py-1.5 text-xs font-bold text-cobalt-700"
                >
                  <User className="h-3.5 w-3.5" />
                  Dashboard
                </Link>
                {user.role === "ADMIN" && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Admin
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-navy-900"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-cobalt-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
