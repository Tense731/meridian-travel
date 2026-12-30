"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Plane,
  Radar,
  Ticket,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useApp } from "@/context/AppContext";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview & Stats", icon: BarChart3, exact: true },
  { href: "/admin/bookings", label: "Bookings & Tickets", icon: Ticket },
  { href: "/admin/passengers", label: "Passenger Records", icon: UserCheck },
  { href: "/admin/flights", label: "Flight Schedules", icon: Plane },
  { href: "/admin/tracking", label: "Flight Tracking", icon: Radar },
  { href: "/admin/customers", label: "Customers", icon: Users },
];

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, authLoading, logout } = useApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-cobalt-600" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="card-elevated max-w-md rounded-3xl p-8 text-center">
          <Lock className="mx-auto h-12 w-12 text-navy-900" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-navy-900">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with a Meridian Operations Administrator account to manage
            bookings, passenger records, flights, and tracking operations.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/auth/login"
              className="rounded-xl bg-cobalt-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-cobalt-700"
            >
              Sign In as Admin
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-navy-900 hover:bg-slate-50"
            >
              Back to Site
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navContent = (
    <div className="flex h-full flex-col bg-navy-950 text-slate-300">
      <div className="flex h-18 items-center justify-between border-b border-white/10 px-5">
        <Link href="/admin">
          <BrandLogo variant="light" size="sm" showTagline />
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-5 pb-2 text-[10px] font-bold tracking-widest text-slate-500 uppercase">
        Operations Console
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {ADMIN_NAV.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname?.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-cobalt-600 text-white shadow-sm"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-2">
        <div className="rounded-xl bg-white/5 px-3 py-2.5">
          <div className="truncate text-xs font-bold text-white">
            {user.fullName}
          </div>
          <div className="truncate text-[11px] text-slate-400">
            {user.email}
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Public Site
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/");
            }}
            className="flex cursor-pointer items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            title="Sign Out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-68 shrink-0">{navContent}</div>
          <div
            className="flex-1 bg-navy-950/60"
            onClick={() => setSidebarOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur-md sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-navy-900 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="font-display text-xl font-extrabold text-navy-900 sm:text-2xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-slate-500">{subtitle}</p>
                )}
              </div>
            </div>
            {actions && <div className="flex items-center gap-2.5">{actions}</div>}
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
