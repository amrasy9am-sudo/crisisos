import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseStateTable, stateUrl, toIsoLocal } from "@/lib/infobanjir";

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
