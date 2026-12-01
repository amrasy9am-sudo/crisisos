import type { Station, Status, Warning } from "./types";

/** data.gov.my returns numbers as numbers, strings or sentinel values such as -9999. */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, "").trim());
  if (!Number.isFinite(n) || n <= -9000) return null;
  return n;
}

export function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v).trim();
}

/** Map the JPS indicator text, if present, to a status. */
export function statusFromIndicator(v: unknown): Status | null {
  const s = str(v).toLowerCase();
  if (!s) return null;
  if (s.includes("danger") || s.includes("bahaya")) return "danger";
  if (s.includes("warning") || s.includes("amaran")) return "warning";
  if (s.includes("alert") || s.includes("waspada")) return "alert";
  if (s.includes("normal")) return "normal";
  return null;
}

/** Derive status from level and thresholds. Thresholds that are missing are skipped. */
export function statusFromThresholds(level: number | null, t: Station["thresholds"]): Status {
  if (level === null) return "unknown";
  if (t.danger !== null && level >= t.danger) return "danger";
  if (t.warning !== null && level >= t.warning) return "warning";
  if (t.alert !== null && level >= t.alert) return "alert";
  if (t.danger === null && t.warning === null && t.alert === null) return "unknown";
  return "normal";
}

function trendFrom(v: unknown, change: number | null): Station["trend"] {
  const s = str(v).toLowerCase();
  if (s.includes("up") || s.includes("ris") || s.includes("naik") || s.includes("increas")) return "rising";
  if (s.includes("down") || s.includes("fall") || s.includes("turun") || s.includes("decreas")) return "falling";
  if (s.includes("steady") || s.includes("same") || s.includes("tetap") || s.includes("constant")) return "steady";
  if (change === null) return "unknown";
  if (change > 0.005) return "rising";
  if (change < -0.005) return "falling";
  return "steady";
}

/** Normalise one record from https://api.data.gov.my/flood-warning */
export function parseStation(r: Record<string, unknown>): Station | null {
  const lat = num(r.latitude);
  const lon = num(r.longitude);
  const id = str(r.station_id) || str(r.station_name);
  if (!id || lat === null || lon === null) return null;
  const thresholds = {
    normal: num(r.water_level_normal_level),
    alert: num(r.water_level_alert_level),
    warning: num(r.water_level_warning_level),
    danger: num(r.water_level_danger_level),
  };
  const level = num(r.water_level_current);
  const change = num(r.water_level_increment);
  const computed = statusFromThresholds(level, thresholds);
  const indicated = statusFromIndicator(r.water_level_indicator);
  // Prefer the thresholds when we can compute them; fall back to the JPS indicator text.
  const status: Status = computed !== "unknown" ? computed : indicated ?? "unknown";
  return {
    id,
    name: str(r.station_name) || id,
    district: str(r.district),
    state: str(r.state),
    basin: str(r.main_basin) || str(r.sub_basin),
    lat,
    lon,
    level,
    change,
    trend: trendFrom(r.water_level_trend, change),
    thresholds,
    status,
    updatedAt: str(r.water_level_update_datetime) || null,
    rain1h: num(r.rainfall_latest_1hr),
    rainToday: num(r.rainfall_total_today),
  };
}

function severityFrom(title: string): Warning["severity"] {
  const t = title.toLowerCase();
  if (t.includes("bahaya") || t.includes("danger")) return "danger";
  if (t.includes("buruk") || t.includes("severe") || t.includes("teruk")) return "severe";
  if (t.includes("waspada") || t.includes("alert")) return "alert";
  return "advisory";
}

/** Normalise one record from https://api.data.gov.my/weather/warning */
export function parseWarning(r: Record<string, unknown>, i: number): Warning {
  const issue = (r.warning_issue ?? {}) as Record<string, unknown>;
  const titleMs = str(issue.title_bm);
  const titleEn = str(issue.title_en);
  return {
    id: `${str(issue.issued)}-${i}`,
    issued: str(issue.issued),
    validFrom: str(r.valid_from) || null,
    validTo: str(r.valid_to) || null,
    titleMs,
    titleEn,
    headingMs: str(r.heading_bm),
    headingEn: str(r.heading_en),
    textMs: str(r.text_bm),
    textEn: str(r.text_en),
    instructionMs: str(r.instruction_bm),
    instructionEn: str(r.instruction_en),
    severity: severityFrom(`${titleEn} ${titleMs} ${str(r.heading_en)}`),
  };
}
