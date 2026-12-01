export type Status = "normal" | "alert" | "warning" | "danger" | "unknown";

export interface Station {
  id: string;
  name: string;
  district: string;
  state: string;
  basin: string;
  lat: number;
  lon: number;
  level: number | null;
  /** change since previous reading, metres (positive = rising) */
  change: number | null;
  trend: "rising" | "falling" | "steady" | "unknown";
  thresholds: { normal: number | null; alert: number | null; warning: number | null; danger: number | null };
  status: Status;
  updatedAt: string | null;
  rain1h: number | null;
  rainToday: number | null;
}

export interface Warning {
  id: string;
  issued: string;
  validFrom: string | null;
  validTo: string | null;
  titleMs: string;
  titleEn: string;
  headingMs: string;
  headingEn: string;
  textMs: string;
  textEn: string;
  instructionMs: string;
  instructionEn: string;
  severity: "advisory" | "alert" | "severe" | "danger";
}

export interface Feed<T> {
  items: T[];
  /** "live" when fetched from data.gov.my, "sample" when the bundled snapshot is used */
  source: "live" | "sample";
  fetchedAt: string;
  error?: string;
}

export const STATUS_ORDER: Record<Status, number> = { danger: 4, warning: 3, alert: 2, normal: 1, unknown: 0 };

export const STATUS_LABEL: Record<Status, { en: string; ms: string }> = {
  normal: { en: "Normal", ms: "Normal" },
  alert: { en: "Alert", ms: "Waspada" },
  warning: { en: "Warning", ms: "Amaran" },
  danger: { en: "Danger", ms: "Bahaya" },
  unknown: { en: "No data", ms: "Tiada data" },
};
