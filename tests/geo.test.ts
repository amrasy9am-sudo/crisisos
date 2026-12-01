import { describe, expect, it } from "vitest";
import { distanceKm, riskAt } from "@/lib/geo";
import type { Station } from "@/lib/types";

const st = (id: string, lat: number, lon: number, status: Station["status"]): Station => ({
  id, name: id, district: "", state: "", basin: "", lat, lon, level: 1, change: 0, trend: "steady",
  thresholds: { normal: 0, alert: 1, warning: 2, danger: 3 }, status, updatedAt: "2026-12-01 20:00:00", rain1h: null, rainToday: null,
});

describe("distanceKm", () => {
  it("Kota Bharu to Kuala Lumpur is about 350 km", () => {
    expect(distanceKm({ lat: 6.125, lon: 102.238 }, { lat: 3.139, lon: 101.687 })).toBeGreaterThan(320);
    expect(distanceKm({ lat: 6.125, lon: 102.238 }, { lat: 3.139, lon: 101.687 })).toBeLessThan(360);
  });
});

describe("riskAt", () => {
  const here = { lat: 6.04, lon: 102.14 };
  const now = Date.parse("2026-12-01T21:00:00+08:00");
  it("is high when a gauge within 10 km is in danger", () => {
    expect(riskAt([st("a", 6.05, 102.14, "danger"), st("b", 6.0, 102.1, "normal")], here, now).level).toBe("high");
  });
  it("is medium when the danger gauge is 10 to 25 km away", () => {
    expect(riskAt([st("a", 6.2, 102.14, "danger")], here, now).level).toBe("medium");
  });
  it("is low when nearby gauges are normal", () => {
    expect(riskAt([st("a", 6.05, 102.14, "normal")], here, now).level).toBe("low");
  });
  it("is unknown when no gauge is within 25 km", () => {
    expect(riskAt([st("a", 3.1, 101.6, "danger")], here, now).level).toBe("unknown");
  });
  it("ignores readings older than 6 hours", () => {
    const old = { ...st("a", 6.05, 102.14, "danger"), updatedAt: "2026-12-01 08:00:00" };
    expect(riskAt([old], here, now).level).toBe("unknown");
  });
  it("ignores gauges without coordinates", () => {
    const nowhere = { ...st("a", 0, 0, "danger"), lat: null, lon: null };
    expect(riskAt([nowhere], here, now).level).toBe("unknown");
  });
});
