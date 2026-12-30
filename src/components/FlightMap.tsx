"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Crosshair, Info, Maximize2, Navigation } from "lucide-react";
import {
  formatCoordinates,
  greatCircleBearingDegrees,
  interpolateGreatCircle,
} from "@/lib/format";
import type { FlightTrackingRecord } from "@/types";
import type L from "leaflet";

interface FlightMapProps {
  flight: FlightTrackingRecord;
}

/** Splits a sequence of lat/lon coordinates so polylines never streak across the antimeridian */
function splitAntimeridian(pts: Array<[number, number]>): Array<Array<[number, number]>> {
  if (pts.length === 0) return [];
  const chunks: Array<Array<[number, number]>> = [[]];
  for (let i = 0; i < pts.length; i++) {
    const curr = pts[i];
    if (i > 0) {
      const prev = pts[i - 1];
      if (Math.abs(curr[1] - prev[1]) > 180) {
        chunks.push([curr]);
        continue;
      }
    }
    chunks[chunks.length - 1].push(curr);
  }
  return chunks.filter((c) => c.length > 0);
}

function buildAircraftSvgHtml(headingDegrees: number, status: string): string {
  const fill =
    status === "CANCELLED"
      ? "#E11D48"
      : status === "DELAYED"
        ? "#D97706"
        : "#1668E3";
  const ring =
    status === "IN_FLIGHT" || status === "DEPARTED"
      ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${fill};opacity:0.22;animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>`
      : "";

  return `
    <div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
      ${ring}
      <div style="width:36px;height:36px;border-radius:9999px;background:#ffffff;border:2.5px solid ${fill};box-shadow:0 4px 14px rgba(11,31,58,0.32);display:flex;align-items:center;justify-content:center;transform:rotate(${headingDegrees}deg);transition:transform 250ms linear;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="${fill}" xmlns="http://www.w3.org/2000/svg">
          <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
        </svg>
      </div>
    </div>
  `;
}

function buildAirportPinHtml(code: string, isDestination: boolean): string {
  const bg = isDestination ? "#1668E3" : "#0B1F3A";
  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);">
      <div style="background:${bg};color:#ffffff;font-family:monospace;font-size:11px;font-weight:800;padding:3px 7px;border-radius:7px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(11,31,58,0.3);letter-spacing:0.05em;">
        ${code}
      </div>
      <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;border:2.5px solid ${bg};margin-top:2px;box-shadow:0 2px 5px rgba(0,0,0,0.25);"></div>
    </div>
  `;
}

export function FlightMap({ flight }: FlightMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const leafletRef = useRef<typeof L | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const trailLayerRef = useRef<L.LayerGroup | null>(null);
  const aircraftMarkerRef = useRef<L.Marker | null>(null);
  const lastFlightIdRef = useRef<string>("");
  const animProgressRef = useRef<number>(flight.progressPercent);
  const rafRef = useRef<number | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const routeKey = `${flight.id}-${flight.origin}-${flight.destination}`;

  // Precompute 80 points along the geodesic route
  const fullArcPoints = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 80; i++) {
      const p = interpolateGreatCircle(
        flight.originLat,
        flight.originLon,
        flight.destinationLat,
        flight.destinationLon,
        i / 80
      );
      pts.push([p.lat, p.lon]);
    }
    return pts;
  }, [
    flight.originLat,
    flight.originLon,
    flight.destinationLat,
    flight.destinationLon,
  ]);

  // 1. Initialize Leaflet Map once on mount (100% free OpenStreetMap / CartoDB Voyager tiles)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;
      leafletRef.current = leaflet;

      const map = leaflet.map(containerRef.current, {
        center: [flight.currentLat || 35, flight.currentLon || -20],
        zoom: 3,
        minZoom: 2,
        maxZoom: 12,
        zoomControl: true,
        worldCopyJump: true,
      });

      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 18,
        })
        .addTo(map);

      routeLayerRef.current = leaflet.layerGroup().addTo(map);
      trailLayerRef.current = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      setMapReady(true);
    })();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Render static route arc & airport pins whenever selected flight changes
  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    const routeLayer = routeLayerRef.current;
    if (!mapReady || !leaflet || !map || !routeLayer) return;

    routeLayer.clearLayers();

    const segments = splitAntimeridian(fullArcPoints);
    for (const seg of segments) {
      leaflet
        .polyline(seg, {
          color: flight.status === "CANCELLED" ? "#E11D48" : "#64748B",
          weight: 2.5,
          opacity: 0.65,
          dashArray: "7 7",
        })
        .addTo(routeLayer);
    }

    // Departure airport marker
    const origIcon = leaflet.divIcon({
      className: "meridian-airport-pin",
      html: buildAirportPinHtml(flight.origin, false),
      iconSize: [0, 0],
    });
    leaflet
      .marker([flight.originLat, flight.originLon], { icon: origIcon })
      .bindPopup(
        `<strong>${flight.origin} — ${flight.originCity}</strong><br/>${flight.originName}<br/>Terminal ${flight.departureTerminal || "TBA"} • Gate ${flight.departureGate || "TBA"}`
      )
      .addTo(routeLayer);

    // Destination airport marker
    const destIcon = leaflet.divIcon({
      className: "meridian-airport-pin",
      html: buildAirportPinHtml(flight.destination, true),
      iconSize: [0, 0],
    });
    leaflet
      .marker([flight.destinationLat, flight.destinationLon], { icon: destIcon })
      .bindPopup(
        `<strong>${flight.destination} — ${flight.destinationCity}</strong><br/>${flight.destinationName}<br/>Terminal ${flight.arrivalTerminal || "TBA"} • Gate ${flight.arrivalGate || "TBA"}`
      )
      .addTo(routeLayer);

    // Fit bounds cleanly when switching to a different flight
    if (lastFlightIdRef.current !== routeKey) {
      lastFlightIdRef.current = routeKey;
      animProgressRef.current = flight.progressPercent;
      const bounds = leaflet.latLngBounds([
        [flight.originLat, flight.originLon],
        [flight.destinationLat, flight.destinationLon],
      ]);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 6 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, routeKey, fullArcPoints, flight.status]);

  // 3. Smoothly animate aircraft marker & flown trail along the great-circle route
  useEffect(() => {
    const leaflet = leafletRef.current;
    const map = mapRef.current;
    const trailLayer = trailLayerRef.current;
    if (!mapReady || !leaflet || !map || !trailLayer) return;

    const startProgress = animProgressRef.current;
    const targetProgress = flight.progressPercent;
    const animDurationMs = 2400; // smooth glide matching 3s backend poll cadence
    const startTime = performance.now();

    const renderAtProgress = (pct: number) => {
      const clamped = Math.max(0, Math.min(100, pct));
      const frac = clamped / 100;
      const pos = interpolateGreatCircle(
        flight.originLat,
        flight.originLon,
        flight.destinationLat,
        flight.destinationLon,
        frac
      );
      const ahead =
        frac >= 0.985
          ? { lat: flight.destinationLat, lon: flight.destinationLon }
          : interpolateGreatCircle(
              flight.originLat,
              flight.originLon,
              flight.destinationLat,
              flight.destinationLon,
              Math.min(1, frac + 0.015)
            );
      const heading = greatCircleBearingDegrees(
        pos.lat,
        pos.lon,
        ahead.lat,
        ahead.lon
      );

      // Update completed cobalt trail up to current animated aircraft point
      trailLayer.clearLayers();
      if (clamped > 0.2) {
        const steps = Math.max(2, Math.round((clamped / 100) * 60));
        const flownPts: Array<[number, number]> = [];
        for (let i = 0; i <= steps; i++) {
          const p = interpolateGreatCircle(
            flight.originLat,
            flight.originLon,
            flight.destinationLat,
            flight.destinationLon,
            (frac * i) / steps
          );
          flownPts.push([p.lat, p.lon]);
        }
        for (const seg of splitAntimeridian(flownPts)) {
          leaflet
            .polyline(seg, {
              color: flight.status === "CANCELLED" ? "#E11D48" : "#1668E3",
              weight: 3.5,
              opacity: 0.95,
            })
            .addTo(trailLayer);
        }
      }

      const icon = leaflet.divIcon({
        className: "meridian-aircraft-icon",
        html: buildAircraftSvgHtml(heading, flight.status),
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      const popupHtml = `
        <div style="min-width:190px;">
          <div style="font-weight:800;color:#0B1F3A;font-size:13px;">${flight.airlineName} ${flight.flightNumber}</div>
          <div style="color:#64748B;font-size:11px;margin-bottom:6px;">${flight.aircraft}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;">
            <div><strong>Progress:</strong> ${clamped.toFixed(1)}%</div>
            <div><strong>Heading:</strong> ${heading}°</div>
            <div><strong>Altitude:</strong> ${flight.altitudeFeet.toLocaleString()} ft</div>
            <div><strong>Speed:</strong> ${flight.groundSpeedKnots} kts</div>
          </div>
          <div style="margin-top:5px;font-family:monospace;font-size:10px;color:#1668E3;">${formatCoordinates(pos.lat, pos.lon)}</div>
        </div>
      `;

      if (!aircraftMarkerRef.current) {
        aircraftMarkerRef.current = leaflet
          .marker([pos.lat, pos.lon], { icon, zIndexOffset: 1000 })
          .bindPopup(popupHtml)
          .addTo(map);
      } else {
        aircraftMarkerRef.current.setLatLng([pos.lat, pos.lon]);
        aircraftMarkerRef.current.setIcon(icon);
        aircraftMarkerRef.current.setPopupContent(popupHtml);
      }
    };

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    if (Math.abs(targetProgress - startProgress) < 0.01) {
      renderAtProgress(targetProgress);
      animProgressRef.current = targetProgress;
      return;
    }

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / animDurationMs);
      const current = startProgress + (targetProgress - startProgress) * t;
      animProgressRef.current = current;
      renderAtProgress(current);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    mapReady,
    flight.id,
    flight.originLat,
    flight.originLon,
    flight.destinationLat,
    flight.destinationLon,
    flight.progressPercent,
    flight.status,
    flight.altitudeFeet,
    flight.groundSpeedKnots,
    flight.airlineName,
    flight.flightNumber,
    flight.aircraft,
  ]);

  const handleRecenterRoute = () => {
    const map = mapRef.current;
    const leaflet = leafletRef.current;
    if (!map || !leaflet) return;
    const bounds = leaflet.latLngBounds([
      [flight.originLat, flight.originLon],
      [flight.destinationLat, flight.destinationLon],
    ]);
    map.fitBounds(bounds, { padding: [55, 55], maxZoom: 6 });
  };

  const handleFocusAircraft = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setView([flight.currentLat, flight.currentLon], 5, { animate: true });
    aircraftMarkerRef.current?.openPopup();
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
      {/* Top Floating HUD */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 left-13 z-[400] flex flex-wrap items-center justify-between gap-1.5 sm:top-3 sm:right-3 sm:left-14 sm:gap-2">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-navy-900 shadow-md backdrop-blur-md sm:gap-2 sm:px-3 sm:text-xs">
          <Compass className="h-3.5 w-3.5 shrink-0 text-cobalt-600" />
          <span className="font-mono font-bold">
            {flight.origin} → {flight.destination}
          </span>
          <span className="hidden text-slate-300 sm:inline">•</span>
          <span className="hidden sm:inline">
            {flight.distanceTotalKm.toLocaleString()} km
          </span>
          <span className="text-slate-300">•</span>
          <span className="text-cobalt-700">
            {flight.distanceRemainingKm.toLocaleString()} km left
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFocusAircraft}
            title="Center on aircraft"
            className="flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-2.5 text-[11px] font-bold text-navy-900 shadow-md hover:bg-cobalt-50 hover:text-cobalt-700"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Aircraft</span>
          </button>
          <button
            type="button"
            onClick={handleRecenterRoute}
            title="Fit full route"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-navy-900 shadow-md hover:bg-cobalt-50 hover:text-cobalt-700"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Leaflet OpenStreetMap Canvas */}
      <div
        ref={containerRef}
        className="h-[300px] w-full sm:h-[430px]"
        aria-label={`Interactive OpenStreetMap flight tracker for ${flight.flightNumber}`}
      />

      {/* Bottom Map Coordinates & Model Attribution Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-navy-900 px-4 py-2.5 text-[11px] text-slate-300">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 shrink-0 text-blue-400" />
          <span>
            Modelled great-circle flight tracking • Leaflet &amp; OpenStreetMap
            (sample project telemetry)
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-blue-200">
          <span className="inline-flex items-center gap-1">
            <Navigation className="h-3 w-3 text-sky-400" />
            {formatCoordinates(flight.currentLat, flight.currentLon)}
          </span>
          <span>HDG {String(flight.headingDegrees).padStart(3, "0")}°</span>
        </div>
      </div>
    </div>
  );
}
