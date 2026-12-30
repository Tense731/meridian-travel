import React from "react";
import { Check } from "lucide-react";

const STEPS = [
  { num: 1, label: "Select Flights", short: "Flights" },
  { num: 2, label: "Passenger Details", short: "Passengers" },
  { num: 3, label: "Review & Confirm", short: "Review" },
  { num: 4, label: "Digital Ticket & QR", short: "Ticket" },
];

export function BookingStepper({ currentStep }: { currentStep: 1 | 2 | 3 | 4 }) {
  const activeStep = STEPS.find((s) => s.num === currentStep) ?? STEPS[0];
  const progressPct = (currentStep / STEPS.length) * 100;

  return (
    <div className="no-print border-b border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8">
        {/* Clean Mobile Stepper (zero overlap / zero horizontal scroll) */}
        <div className="sm:hidden">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-navy-900">
              Step {currentStep} of {STEPS.length}:{" "}
              <span className="text-cobalt-600">{activeStep.label}</span>
            </span>
            <span className="font-mono font-bold text-slate-500">
              {Math.round(progressPct)}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-cobalt-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Desktop & Tablet Full Horizontal Stepper */}
        <ol className="hidden items-center justify-between gap-2 sm:flex">
          {STEPS.map((step, i) => {
            const done = step.num < currentStep;
            const active = step.num === currentStep;
            return (
              <li
                key={step.num}
                className="flex flex-1 items-center gap-2.5 last:flex-none"
              >
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                          ? "bg-cobalt-600 text-white ring-4 ring-cobalt-100"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" /> : step.num}
                  </span>
                  <span
                    className={`text-xs font-bold md:text-sm ${
                      active
                        ? "text-navy-900"
                        : done
                          ? "text-emerald-700"
                          : "text-slate-400"
                    }`}
                  >
                    <span className="hidden md:inline">{step.label}</span>
                    <span className="md:hidden">{step.short}</span>
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={`h-0.5 flex-1 rounded ${
                      done ? "bg-emerald-500" : "bg-slate-200"
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
