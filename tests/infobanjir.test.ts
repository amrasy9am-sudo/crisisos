import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseSeries, parseStateTable, stateUrl, toIsoLocal } from "@/lib/infobanjir";

const html = readFileSync(join(__dirname, "fixtures", "infobanjir-prk.html"), "utf8");

describe("toIsoLocal", () => {
  it("converts the Public InfoBanjir timestamp", () => {
    expect(toIsoLocal("01/12/2026 21:45")).toBe("2026-12-01 21:45:00");
    expect(toIsoLocal("-")).toBeNull();
  });
});

describe("parseStateTable", () => {
  const rows = parseStateTable(html, "PRK");

  it("reads every station row", () => {
    expect(rows.map((r) => r.id)).toEqual(["5207406_", "5006021_", "25790"]);
    expect(rows[0]).toMatchObject({
      name: "Sg. Mengkuang di Kg. Sg. Kuning",
      district: "Larut Matang dan Selama",
      state: "PERAK",
      basin: "Sungai Kerian",
      level: 16.97,
      thresholds: { normal: 17.4, alert: 19.5, warning: 19.8, danger: 20 },
      updatedAt: "2026-12-01 21:15:00",
    });
  });

  it("uses the status JPS marks on the reading cell", () => {
    expect(rows.map((r) => r.status)).toEqual(["normal", "warning", "alert"]);
  });

  it("attaches coordinates when the station is known, null otherwise", () => {
    expect(rows[1].lat).toBeCloseTo(5.0183, 3);
    expect(rows[2].lon).toBeCloseTo(101.0625, 3);
    expect(rows[0].lat).toBeNull();
  });

  it("returns nothing for an empty table", () => {
    expect(parseStateTable("<table><tbody></tbody></table>", "PTJ")).toEqual([]);
  });

  it("builds the per-state URL", () => {
    expect(stateUrl("KEL")).toContain("state=KEL");
  });
});

describe("parseSeries", () => {
  const body = {
    info: { name: "Sg. Kampar", danger: "23.4" },
    values: [
      { dt: "24/11/2026 00:05", final: "21.92" },
      { dt: "24/11/2026 00:00", final: "21.93" },
      { dt: "24/11/2026 00:15", final: "" , clean: "21.90" },
      { dt: "24/11/2026 00:30", final: "-9999" },
    ],
  };
  it("reads, sorts and converts to instants", () => {
    expect(parseSeries(body)).toEqual([
      { t: "2026-11-24T00:00:00+08:00", level: 21.93 },
      { t: "2026-11-24T00:05:00+08:00", level: 21.92 },
      { t: "2026-11-24T00:15:00+08:00", level: 21.9 },
    ]);
  });
  it("thins to a cadence", () => {
    expect(parseSeries(body, 15).map((p) => p.t.slice(11, 16))).toEqual(["00:00", "00:15"]);
  });
  it("tolerates junk", () => {
    expect(parseSeries(null)).toEqual([]);
  });
});
