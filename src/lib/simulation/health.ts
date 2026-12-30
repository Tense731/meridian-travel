import { isCustomEncryptionKeyConfigured } from "@/lib/security/crypto";
import type { SimulationSystemHealth } from "@/types";

export function getSimulationSystemHealth(): SimulationSystemHealth {
  return {
    database: {
      engine: "SQLite (WAL Mode — Persistent)",
      persistent: true,
      mode: "SELF_CONTAINED",
    },
    flightSimulation: {
      enabled: true,
      backendPersisted: true,
      capabilities: [
        "Persistent International Schedule Catalog & Multi-City Engine",
        "Backend-Persisted Simulated Flight Telemetry & Lifecycle",
        "Automatic Unique Reference, Ticket Number & QR Verification",
      ],
    },
    mapping: {
      provider: "Leaflet + OpenStreetMap (Free / No API Key)",
      apiKeyRequired: false,
    },
    encryption: {
      customKeyConfigured: isCustomEncryptionKeyConfigured(),
      algorithm: "AES-256-GCM (Sensitive Passenger PII)",
    },
  };
}
