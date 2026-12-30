"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useApp } from "@/context/AppContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser, toast } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitLogin = async (em: string, pw: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: em, password: pw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      await refreshUser();
      toast(`Welcome back, ${data.user.fullName}`, "success");
      router.push(data.user.role === "ADMIN" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitLogin(email, password);
  };

  return (
    <div className="flex min-h-[82vh] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="card-elevated rounded-3xl p-8">
          <div className="text-center">
            <div className="flex justify-center">
              <BrandLogo variant="dark" size="lg" />
            </div>
            <h1 className="mt-5 font-display text-2xl font-extrabold text-navy-900">
              Sign in to Meridian
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Access your trips, saved travel documents, or operations console.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-navy-900">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-navy-900">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cobalt-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cobalt-700 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              Sign In
            </button>
          </form>

          {/* Quick Access Accounts */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Quick Sign-In
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail("alex.morgan@meridian-demo.example");
                  setPassword("Traveler2026!");
                  submitLogin(
                    "alex.morgan@meridian-demo.example",
                    "Traveler2026!"
                  );
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-cobalt-200 bg-white px-3 py-2 text-xs font-bold text-cobalt-700 transition hover:bg-cobalt-50"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Traveler Account
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setEmail("admin@meridian-demo.example");
                  setPassword("MeridianAdmin2026!");
                  submitLogin(
                    "admin@meridian-demo.example",
                    "MeridianAdmin2026!"
                  );
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-navy-900 bg-navy-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-navy-800"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Console
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            New to Meridian?{" "}
            <Link
              href="/auth/register"
              className="font-bold text-cobalt-600 hover:underline"
            >
              Create a traveler account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
