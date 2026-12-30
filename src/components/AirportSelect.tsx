"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import { MapPin, Search } from "lucide-react";
import { AIRPORTS, getAirport } from "@/data/aviation";

interface AirportSelectProps {
  label: string;
  value: string;
  onChange: (iata: string) => void;
  placeholder?: string;
  excludeCode?: string;
  compact?: boolean;
}

export function AirportSelect({
  label,
  value,
  onChange,
  placeholder = "City or airport code",
  excludeCode,
  compact = false,
}: AirportSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = getAirport(value);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return AIRPORTS.filter((a) => {
      if (excludeCode && a.iata === excludeCode.toUpperCase()) return false;
      if (!q) return true;
      return (
        a.iata.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q)
      );
    }).slice(0, 10);
  }, [query, excludeCode]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className={`flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white text-left transition hover:border-cobalt-500 focus:border-cobalt-600 focus:ring-2 focus:ring-cobalt-100 focus:outline-none ${
          compact ? "px-3 py-2" : "px-3.5 py-2.5"
        }`}
      >
        <MapPin className="h-4 w-4 shrink-0 text-cobalt-600" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            {label}
          </div>
          {selected ? (
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="font-mono text-sm font-bold text-navy-900">
                {selected.iata}
              </span>
              <span className="truncate text-sm font-medium text-slate-700">
                {selected.city}
              </span>
            </div>
          ) : (
            <div className="truncate text-sm text-slate-400">{placeholder}</div>
          )}
        </div>
      </button>

      {open && (
        <div className="absolute top-full left-0 z-40 mt-2 w-full min-w-[290px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2.5">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city, country, or IATA (e.g. LHR)"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <div className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                No matching international airports found.
              </div>
            ) : (
              filtered.map((airport) => (
                <button
                  key={airport.iata}
                  type="button"
                  onClick={() => {
                    onChange(airport.iata);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-cobalt-50 ${
                    airport.iata === value ? "bg-cobalt-50/80" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-navy-900">
                      {airport.city}, {airport.country}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {airport.name}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {airport.iata}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
