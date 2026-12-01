import type { Station, Status } from "./types";
import { STATUS_ORDER } from "./types";

const R = 6371; // km

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function nearest(stations: Station[], at: { lat: number; lon: number }, n = 5): (Station & { km: number })[] {
  return stations
    .map((s) => ({ ...s, km: distanceKm(at, s) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

export interface RiskResult {
  level: "low" | "medium" | "high" | "unknown";
  reason: string;
  reasonMs: string;
  driver: (Station & { km: number }) | null;
  nearby: (Station & { km: number })[];
}

/**
 * Indicative risk for a point, from the nearest JPS gauges.
 * This is deliberately simple and transparent: it is NOT a household flood model.
 * Gauges further than 25 km are ignored; closer gauges weigh more.
 */
export function riskAt(stations: Station[], at: { lat: number; lon: number }): RiskResult {
  const nearby = nearest(stations, at, 6).filter((s) => s.km <= 25 && s.status !== "unknown");
  if (nearby.length === 0) {
    return {
      level: "unknown",
      reason: "No working JPS gauge within 25 km of this place.",
      reasonMs: "Tiada stesen JPS yang aktif dalam lingkungan 25 km dari lokasi ini.",
      driver: null,
      nearby: nearest(stations, at, 3),
    };
  }
  const worst = nearby.reduce((a, b) => (STATUS_ORDER[b.status] > STATUS_ORDER[a.status] ? b : a));
  const close = worst.km <= 10;
  const map: Record<Status, RiskResult["level"]> = {
    danger: close ? "high" : "medium",
    warning: close ? "high" : "medium",
    alert: "medium",
    normal: "low",
    unknown: "unknown",
  };
  const level = map[worst.status];
  const km = worst.km.toFixed(1);
  const name = `${worst.name}${worst.district ? `, ${worst.district}` : ""}`;
  const reason = `Nearest gauge with the highest status is ${name} (${km} km away), at ${worst.status} level.`;
  const reasonMs = `Stesen berdekatan dengan status tertinggi ialah ${name} (${km} km), pada paras ${
    { danger: "bahaya", warning: "amaran", alert: "waspada", normal: "normal", unknown: "tiada data" }[worst.status]
  }.`;
  return { level, reason, reasonMs, driver: worst, nearby };
}
