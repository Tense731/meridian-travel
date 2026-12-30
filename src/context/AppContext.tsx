"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  FlightOffer,
  FlightSearchParams,
  PassengerInput,
  UserProfile,
} from "@/types";

export interface CheckoutDraft {
  offer: FlightOffer;
  searchParams: FlightSearchParams;
  passengers: PassengerInput[];
  contactEmail: string;
  contactPhone: string;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  currency: string;
  setCurrency: (code: string) => void;
  draft: CheckoutDraft | null;
  setDraft: (draft: CheckoutDraft | null) => void;
  toast: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const DRAFT_KEY = "meridian_checkout_draft_v1";
const CURRENCY_KEY = "meridian_currency_v1";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currency, setCurrencyState] = useState("USD");
  const [draft, setDraftState] = useState<CheckoutDraft | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toast = useCallback(
    (message: string, type: "success" | "error" | "info" = "info") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { user: UserProfile | null };
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    try {
      const savedCurr = localStorage.getItem(CURRENCY_KEY);
      if (savedCurr) setCurrencyState(savedCurr);
      const savedDraft = sessionStorage.getItem(DRAFT_KEY);
      if (savedDraft) setDraftState(JSON.parse(savedDraft));
    } catch {
      // ignore storage errors
    }
  }, [refreshUser]);

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(CURRENCY_KEY, code);
    } catch {
      // ignore
    }
  }, []);

  const setDraft = useCallback((next: CheckoutDraft | null) => {
    setDraftState(next);
    try {
      if (next) {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      } else {
        sessionStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    toast("You have been signed out.", "info");
  }, [toast]);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        logout,
        currency,
        setCurrency,
        draft,
        setDraft,
        toast,
      }}
    >
      {children}
      {/* Floating Toast Viewport */}
      <div
        aria-live="polite"
        className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-fade-up rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-md ${
              t.type === "success"
                ? "border-emerald-200 bg-emerald-50/95 text-emerald-900"
                : t.type === "error"
                  ? "border-rose-200 bg-rose-50/95 text-rose-900"
                  : "border-slate-200 bg-navy-900/95 text-white"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
