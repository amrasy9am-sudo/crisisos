import { describe, expect, it } from "vitest";
import { num, parseStation, parseWarning, statusFromThresholds } from "@/lib/parse";

const t = { normal: 7, alert: 7.6, warning: 8.4, danger: 9 };

describe("num", () => {
  it("parses numbers, numeric strings and rejects sentinels", () => {
    expect(num(9.84)).toBe(9.84);
    expect(num("9.84")).toBe(9.84);
    expect(num("1,234.5")).toBe(1234.5);
    expect(num(-9999)).toBeNull();
    expect(num("")).toBeNull();
    expect(num("n/a")).toBeNull();
  });
});

describe("statusFromThresholds", () => {
  it.each([
    [6.5, "normal"], [7.6, "alert"], [8.5, "warning"], [9.0, "danger"], [12, "danger"],
  ] as const)("level %s is %s", (lvl, want) => expect(statusFromThresholds(lvl, t)).toBe(want));
  it("is unknown without a level or thresholds", () => {
    expect(statusFromThresholds(null, t)).toBe("unknown");
    expect(statusFromThresholds(5, { normal: null, alert: null, warning: null, danger: null })).toBe("unknown");
  });
});

describe("parseStation", () => {
  it("normalises a data.gov.my flood-warning record", () => {
    const s = parseStation({
      station_id: "5622", station_name: "Sg. Golok di Rantau Panjang", district: "Pasir Mas", state: "Kelantan",
      latitude: "6.02", longitude: "101.98", water_level_current: "9.84", water_level_increment: "0.06",
      water_level_alert_level: 7.6, water_level_warning_level: 8.4, water_level_danger_level: 9, water_level_update_datetime: "2026-12-01 19:30:00",
    });
    expect(s).not.toBeNull();
    expect(s!.status).toBe("danger");
    expect(s!.trend).toBe("rising");
    expect(s!.lat).toBeCloseTo(6.02);
  });
  it("falls back to the JPS indicator when thresholds are missing", () => {
    const s = parseStation({ station_id: "1", latitude: 5, longitude: 102, water_level_current: 3, water_level_indicator: "WARNING" });
    expect(s!.status).toBe("warning");
  });
  it("skips records without coordinates", () => {
    expect(parseStation({ station_id: "1", water_level_current: 3 })).toBeNull();
  });
});

describe("parseWarning", () => {
  it("reads nested warning_issue fields and severity", () => {
    const w = parseWarning({ warning_issue: { issued: "2026-12-01T18:00:00", title_bm: "Amaran Hujan Berterusan (Bahaya)", title_en: "" }, valid_to: "2026-12-04T23:59:00", text_bm: "Kelantan" }, 0);
    expect(w.severity).toBe("danger");
    expect(w.titleMs).toContain("Hujan");
  });
});
