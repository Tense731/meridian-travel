"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { formatCabinLabel, formatCurrency, formatDateShort } from "@/lib/format";

interface AdminCustomerRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: string;
  preferredCurrency: string;
  preferredCabin: string;
  homeAirport: string | null;
  nationality: string | null;
  createdAt: string;
  bookingCount: number;
  totalSpendUsd: number;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/customers", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.customers) setCustomers(d.customers);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminShell
      title="Customers & Accounts"
      subtitle="View registered travelers, booking volume, preferred cabins, and lifetime preview spend"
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
                  <th className="px-5 py-3.5">Account Holder</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5">Preferences</th>
                  <th className="px-4 py-3.5 text-center">Bookings</th>
                  <th className="px-4 py-3.5 text-right">Total Spend</th>
                  <th className="px-5 py-3.5 text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-white">
                          {c.fullName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold text-navy-900">
                            {c.fullName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {c.nationality || "Not specified"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          c.role === "ADMIN"
                            ? "bg-navy-900 text-white"
                            : "bg-cobalt-50 text-cobalt-700"
                        }`}
                      >
                        {c.role === "ADMIN" ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <User className="h-3 w-3" />
                        )}
                        {c.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Mail className="h-3 w-3 text-slate-400" />
                        {c.email}
                      </div>
                      {c.phone && (
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {c.phone}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <div>{formatCabinLabel(c.preferredCabin)}</div>
                      <div className="text-[11px] text-slate-400">
                        Hub: {c.homeAirport || "—"} • {c.preferredCurrency}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono text-sm font-extrabold text-navy-900">
                      {c.bookingCount}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-cobalt-700">
                      {formatCurrency(c.totalSpendUsd, "USD")}
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-500">
                      {formatDateShort(c.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
