import type { Station } from "./types";

export function fmtLevel(v: number | null, digits = 2) {
  return v === null ? "-" : v.toFixed(digits);
}

export function fmtChange(v: number | null) {
  if (v === null) return "-";
  const s = v > 0 ? "+" : "";
  return `${s}${v.toFixed(2)}`;
}

/** "2026-12-01 19:30:00" → "1 Dis, 19:30" (Malaysia time) */
export function fmtWhen(v: string | null) {
  if (!v) return "-";
  const m = v.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  if (!m) return v;
  const mon = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"][Number(m[2]) - 1];
  return `${Number(m[3])} ${mon}, ${m[4]}:${m[5]}`;
}

export function aboveDanger(s: Station): number | null {
  if (s.level === null || s.thresholds.danger === null) return null;
  return s.level - s.thresholds.danger;
}

export const TREND_MS: Record<Station["trend"], string> = { rising: "naik", falling: "turun", steady: "tetap", unknown: "-" };
