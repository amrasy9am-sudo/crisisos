import type { Station, Status } from "./types";
import { num, statusFromThresholds } from "./parse";
import coords from "../../data/station-coords.json";

/**
 * Live river levels from Public InfoBanjir (JPS Malaysia).
 *
 * Why not api.data.gov.my/flood-warning? That dataset stopped updating on 23 Feb 2024
 * (checked 1 Dec 2026), so it is only used here for station coordinates.
 * Public InfoBanjir publishes one HTML table per state; we read those tables,
 * cache them for 5 minutes and attribute JPS on every page.
 */
export const INFOBANJIR_BASE = "https://publicinfobanjir.water.gov.my";

export const STATE_CODES: Record<string, string> = {
  PLS: "PERLIS",
  KDH: "KEDAH",
  PNG: "PULAU PINANG",
  PRK: "PERAK",
  SEL: "SELANGOR",
  WLH: "WILAYAH PERSEKUTUAN KUALA LUMPUR",
  PTJ: "WILAYAH PERSEKUTUAN PUTRAJAYA",
  NSN: "NEGERI SEMBILAN",
  MLK: "MELAKA",
  JHR: "JOHOR",
  PHG: "PAHANG",
  TRG: "TERENGGANU",
  KEL: "KELANTAN",
  SRK: "SARAWAK",
  SAB: "SABAH",
  WLP: "WILAYAH PERSEKUTUAN LABUAN",
};

export function stateUrl(code: string): string {
  return `${INFOBANJIR_BASE}/aras-air/data-paras-air/aras-air-data/?state=${code}&district=ALL&station=ALL&lang=en`;
}

const COORDS = new Map<string, [number, number]>(
  Object.entries(coords as unknown as Record<string, [number, number]>).map(([k, v]) => [k.trim(), v]),
);

function decode(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cell(row: string, key: string): { text: string; attrs: string; inner: string } | null {
  const re = new RegExp(`<td([^>]*data-th='${key.replace(/[()]/g, "\\$&")}'[^>]*)>([\\s\\S]*?)</td>`, "i");
  const m = row.match(re);
  if (!m) return null;
  return { attrs: m[1], inner: m[2], text: decode(m[2]) };
}

/** "01/12/2026 21:45" (Malaysia time) -> "2026-12-01 21:45:00" */
export function toIsoLocal(v: string): string | null {
  const m = v.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  return `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")} ${h.padStart(2, "0")}:${mi}:00`;
}

function statusFromCellId(attrs: string): Status | null {
  const m = attrs.match(/\bid='(normal|alert|warning|danger)'/i);
  return m ? (m[1].toLowerCase() as Status) : null;
}

/** Parse one state's table. Stations without known coordinates keep lat/lon null. */
export function parseStateTable(html: string, stateCode: string): Station[] {
  const out: Station[] = [];
  const parts = html.split(/<tr\s+class='item'>/i).slice(1);
  for (const part of parts) {
    const row = part.split(/<\/tbody>/i)[0];
    const name = cell(row, "Station Name")?.text ?? "";
    const wl = cell(row, "wl");
    if (!name || !wl) continue;
    const gid = (wl.inner.match(/stationid=([^'"&]+)/) ?? [])[1]?.trim() ?? "";
    const code = cell(row, "Station ID")?.text ?? "";
    const id = gid || code || name;
    const level = num(wl.text);
    const thresholds = {
      normal: num(cell(row, "Normal")?.text),
      alert: num(cell(row, "Alert")?.text),
      warning: num(cell(row, "Warning")?.text),
      danger: num(cell(row, "Danger")?.text),
    };
    // JPS marks the reading cell with id='alert' | 'warning' | 'danger'; no id means normal.
    const marked = statusFromCellId(wl.attrs);
    const status: Status = level === null ? "unknown" : marked ?? (statusFromThresholds(level, thresholds) === "unknown" ? "unknown" : "normal");
    const c = COORDS.get(id);
    out.push({
      id,
      name,
      district: cell(row, "District")?.text ?? "",
      state: STATE_CODES[stateCode] ?? stateCode,
      basin: cell(row, "Main Basin (mm)")?.text || cell(row, "Sub River Basin (mm)")?.text || "",
      lat: c ? c[0] : null,
      lon: c ? c[1] : null,
      level,
      change: null,
      trend: "unknown",
      thresholds,
      status,
      updatedAt: toIsoLocal(cell(row, "Last Update")?.text ?? ""),
      rain1h: null,
      rainToday: null,
    });
  }
  return out;
}

export function seriesUrl(id: string): string {
  return `${INFOBANJIR_BASE}/wp-content/themes/enlighten/query/getwaterlevellast7dayslead.php?extra=&station=${encodeURIComponent(id)}`;
}

export interface SeriesPoint {
  /** ISO instant */
  t: string;
  level: number;
}

/**
 * Parse JPS's 7-day, 5-minute series for one gauge (the data behind its hydrograph page).
 * `everyMinutes` thins it out, keeping readings on that boundary (15 matches our ingest cadence).
 */
export function parseSeries(body: unknown, everyMinutes = 5): SeriesPoint[] {
  const values = (body as { values?: { dt?: string; final?: unknown; clean?: unknown }[] })?.values;
  if (!Array.isArray(values)) return [];
  const out: SeriesPoint[] = [];
  for (const v of values) {
    const iso = toIsoLocal(String(v.dt ?? ""));
    const level = num(v.final) ?? num(v.clean);
    if (!iso || level === null) continue;
    const minute = Number(iso.slice(14, 16));
    if (minute % everyMinutes !== 0) continue;
    out.push({ t: iso.replace(" ", "T") + "+08:00", level });
  }
  return out.sort((a, b) => a.t.localeCompare(b.t));
}
