import { describe, expect, it } from "vitest";
import { activeWarnings } from "@/lib/data";
import type { Warning } from "@/lib/types";

const w = (over: Partial<Warning>): Warning => ({
  id: Math.random().toString(36), issued: "2026-12-01T22:00:00", validFrom: null, validTo: "2026-12-03T23:59:59",
  titleMs: "Amaran Ribut Petir", titleEn: "Thunderstorm Warning", headingMs: "", headingEn: "",
  textMs: "Ribut petir di Perak", textEn: "", instructionMs: "", instructionEn: "", severity: "alert", ...over,
});
const now = Date.parse("2026-12-01T22:10:00+08:00");

describe("activeWarnings", () => {
  it("drops 'Tiada Nasihat' notices", () => {
    expect(activeWarnings([w({ titleMs: "Tiada Nasihat", titleEn: "No Advisory", validTo: null })], now)).toEqual([]);
  });
  it("keeps one copy of a repeated warning, the one valid longest", () => {
    const out = activeWarnings([w({ validTo: "2026-12-02T02:00:00" }), w({ validTo: "2026-12-03T23:59:59" })], now);
    expect(out).toHaveLength(1);
    expect(out[0].validTo).toBe("2026-12-03T23:59:59");
  });
  it("drops expired warnings", () => {
    expect(activeWarnings([w({ validTo: "2026-12-01T20:00:00" })], now)).toEqual([]);
  });
});
