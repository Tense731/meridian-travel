import React from "react";

interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md";
}

const STATUS_STYLES: Record<string, string> = {
  CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  TICKETED: "bg-blue-50 text-cobalt-700 border-blue-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
  REFUNDED: "bg-slate-100 text-slate-700 border-slate-300",

  SCHEDULED: "bg-slate-100 text-slate-700 border-slate-200",
  BOARDING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  DEPARTED: "bg-sky-50 text-sky-700 border-sky-200",
  IN_FLIGHT: "bg-blue-50 text-cobalt-700 border-blue-200",
  DELAYED: "bg-amber-50 text-amber-800 border-amber-200",
  LANDED: "bg-teal-50 text-teal-700 border-teal-200",
  ARRIVED: "bg-emerald-50 text-emerald-700 border-emerald-200",

  SIMULATION: "bg-cobalt-50 text-cobalt-700 border-cobalt-200",
};

const STATUS_LABELS: Record<string, string> = {
  IN_FLIGHT: "In-Flight",
  SIMULATION: "Simulated Engine",
};

export function StatusBadge({ status, size = "sm" }: StatusBadgeProps) {
  const style =
    STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 border-slate-200";
  const label = STATUS_LABELS[status] ?? status.replace(/_/g, " ");
  const pad = size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]";

  const isPulsing =
    status === "IN_FLIGHT" || status === "BOARDING" || status === "DEPARTED";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold tracking-wide ${pad} ${style}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isPulsing ? "animate-pulse bg-current" : "bg-current"
        }`}
      />
      {label}
    </span>
  );
}
