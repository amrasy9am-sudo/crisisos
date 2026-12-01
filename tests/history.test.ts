import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { countsAt, events, health, historyFor, hoursToDanger, ingest, sparklines, trends, type Sql } from "@/lib/history";
import type { Station, Status } from "@/lib/types";
import { SCHEMA_SQL } from "@/lib/schema";

const schema = SCHEMA_SQL;

function station(id: string, level: number, status: Status, at: string): Station {
  return {
    id, name: `Sg. ${id}`, district: "Pasir Mas", state: "KELANTAN", basin: "Sungai Golok", lat: 6, lon: 102,
    level, change: null, trend: "unknown", thresholds: { normal: 5, alert: 7, warning: 8, danger: 9 }, status, updatedAt: at, rain1h: null, rainToday: null,
  };
}

let sql: Sql;
beforeEach(async () => {
  const db = new PGlite();
  await db.exec(schema);
  sql = { query: async (text, params) => (await db.query(text, params as unknown[])).rows as never };
});

/** Feed four readings 15 minutes apart, the way the scheduler would. */
async function feed(levels: number[], statuses: Status[], start = "2026-12-01T20:00:00+08:00") {
  const t0 = Date.parse(start);
  for (let i = 0; i < levels.length; i++) {
    const t = new Date(t0 + i * 15 * 60_000);
    const myt = new Date(t.getTime() + 8 * 3_600_000).toISOString().slice(0, 19).replace("T", " ");
    const r = await ingest(sql, [station("A", levels[i], statuses[i], myt), station("B", 6, "normal", myt)], "live", t);
    expect(r.skipped).toBe(false);
  }
  return new Date(t0 + (levels.length - 1) * 15 * 60_000);
}

describe("ingest", () => {
  it("stores readings once and throttles repeated calls", async () => {
    const now = new Date("2026-12-01T13:00:00Z");
    const s = [station("A", 7.5, "alert", "2026-12-01 21:00:00")];
    expect((await ingest(sql, s, "live", now)).inserted).toBe(1);
    const again = await ingest(sql, s, "live", new Date(now.getTime() + 60_000));
    expect(again.skipped).toBe(true);
    const later = await ingest(sql, s, "live", new Date(now.getTime() + 20 * 60_000));
    expect(later.inserted).toBe(0); // same JPS timestamp, nothing new
    expect((await health(sql)).readings).toBe(1);
  });

  it("stores nothing when the feed is the sample", async () => {
    const r = await ingest(sql, [station("A", 7.5, "alert", "2026-12-01 21:00:00")], "sample");
    expect(r.skipped).toBe(true);
    expect((await health(sql)).readings).toBe(0);
  });
});

describe("queries", () => {
  it("history, trend, counts, events and sparklines", async () => {
    const now = await feed([6.8, 7.1, 7.5, 8.1], ["normal", "alert", "alert", "warning"]);
    const h = await historyFor(sql, "A", 24, now);
    expect(h.map((p) => p.level)).toEqual([6.8, 7.1, 7.5, 8.1]);

    const t = (await trends(sql, now)).get("A")!;
    expect(t.n).toBe(4);
    expect(t.ratePerHour!).toBeCloseTo(1.72, 1); // about 0.43 m per 15 min

    const nowCounts = await countsAt(sql, now);
    expect(nowCounts.warning).toBe(1);
    const before = await countsAt(sql, new Date(now.getTime() - 45 * 60_000));
    expect(before.normal).toBe(2);

    const ev = await events(sql, 24, now);
    expect(ev.map((e) => `${e.from}>${e.to}`)).toEqual(["alert>warning", "normal>alert"]);
    expect(ev[0].name).toBe("Sg. A");

    const sp = await sparklines(sql, ["A"], 3, now);
    expect(sp.get("A")!.length).toBe(3);
    expect(sp.get("A")![2]).toBeCloseTo(8.1, 3);
  });

  it("estimates hours to danger only when rising and close", () => {
    expect(hoursToDanger(8.1, 9, 0.45)).toBeCloseTo(2, 3);
    expect(hoursToDanger(8.1, 9, -0.1)).toBeNull();
    expect(hoursToDanger(9.2, 9, 0.5)).toBeNull();
    expect(hoursToDanger(5, 9, 0.01)).toBeNull(); // 400 h away
  });
});

describe("rateFromPoints", () => {
  it("fits a slope over the last two hours", async () => {
    const { rateFromPoints } = await import("@/lib/history");
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    const pts = [0, 1, 2, 3, 4].map((i) => ({ t: new Date(t0 + i * 900_000).toISOString(), level: 5 + i * 0.1, status: "normal" as const }));
    expect(rateFromPoints(pts)).toBeCloseTo(0.4, 5);
    expect(rateFromPoints(pts.slice(0, 2))).toBeNull();
  });
});

describe("backfill", () => {
  it("finds stations without history and inserts their series once", async () => {
    const { needingBackfill, insertSeries } = await import("@/lib/history");
    const now = new Date("2026-12-01T14:00:00Z");
    expect(await needingBackfill(sql, ["A", "B"], 10, 8, now)).toEqual(["A", "B"]);
    const pts = Array.from({ length: 12 }, (_, i) => ({ t: new Date(now.getTime() - (11 - i) * 900_000).toISOString(), level: 6 + i * 0.3 }));
    const st = { id: "A", thresholds: { normal: 5, alert: 7, warning: 8, danger: 9 } };
    expect(await insertSeries(sql, st, pts, 72, now)).toBe(12);
    expect(await insertSeries(sql, st, pts, 72, now)).toBe(0);
    expect(await needingBackfill(sql, ["A", "B"], 10, 8, now)).toEqual(["B"]);
    const { markBackfilled } = await import("@/lib/history");
    await markBackfilled(sql, ["B"], now);
    expect(await needingBackfill(sql, ["A", "B"], 10, 8, now)).toEqual([]);
    const ev = await events(sql, 24, now);
    expect(ev.map((e) => e.to)).toEqual(["danger", "warning", "alert"]);
  });
});

describe("countsCompared", () => {
  it("compares the same gauges only", async () => {
    const { countsCompared } = await import("@/lib/history");
    const now = await feed([6.8, 7.1, 7.5, 8.1, 8.2], ["normal", "alert", "alert", "warning", "warning"]);
    const c = await countsCompared(sql, now, 60);
    expect(c.stations).toBe(2);
    expect(c.now.warning).toBe(1);
    expect(c.before.normal).toBe(2);
  });
});

describe("looksTidal", () => {
  it("spots a semi-diurnal tide but not a flood rise", async () => {
    const { looksTidal } = await import("@/lib/history");
    const tide = Array.from({ length: 24 }, (_, h) => 2 + Math.sin((h / 12.4) * 2 * Math.PI));
    const flood = Array.from({ length: 24 }, (_, h) => 5 + (h > 12 ? (h - 12) * 0.2 : 0) + (h % 2 ? 0.01 : 0));
    expect(looksTidal(tide)).toBe(true);
    expect(looksTidal(flood)).toBe(false);
    expect(looksTidal([1, null, 2])).toBe(false);
  });
});
