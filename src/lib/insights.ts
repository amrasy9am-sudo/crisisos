import "server-only";
import { getSql } from "./db";
import { countsCompared, events, health, historyFor, hoursToDanger, sparklines, trends, type Health, type Point, type StatusCounts, type StatusEvent } from "./history";
import type { Station } from "./types";

export interface Rising {
  id: string;
  name: string;
  district: string;
  state: string;
  level: number;
  ratePerHour: number;
  hoursToDanger: number | null;
  status: Station["status"];
  spark: (number | null)[];
}

export interface Insights {
  health: Health;
  /** status counts now and one hour ago over the same gauges, from stored readings */
  counts: { now: StatusCounts; hourAgo: StatusCounts; stations: number } | null;
  /** station id -> metres per hour (2-hour least-squares fit) */
  rates: Record<string, number>;
  rising: Rising[];
  events: StatusEvent[];
}

/** History-based insights for the dashboard. Null when there is no database or it fails. */
export async function getInsights(stations: Station[]): Promise<Insights | null> {
  const sql = getSql();
  if (!sql) return null;
  try {
    const now = new Date();
    const [h, tr, cmp, ev] = await Promise.all([health(sql), trends(sql, now), countsCompared(sql, now, 60), events(sql, 24, now)]);
    const rates: Record<string, number> = {};
    for (const [id, t] of tr) if (t.ratePerHour !== null) rates[id] = t.ratePerHour;

    const byId = new Map(stations.map((s) => [s.id, s]));
    const candidates = Object.entries(rates)
      .filter(([id, r]) => r > 0.005 && byId.get(id)?.level !== null && byId.has(id))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
    const spark = await sparklines(sql, candidates.map(([id]) => id), 24, now);
    const rising: Rising[] = candidates.map(([id, rate]) => {
      const s = byId.get(id)!;
      return {
        id,
        name: s.name,
        district: s.district,
        state: s.state,
        level: s.level!,
        ratePerHour: rate,
        hoursToDanger: hoursToDanger(s.level, s.thresholds.danger, rate),
        status: s.status,
        spark: spark.get(id) ?? [],
      };
    });
    // Only show the comparison once most gauges have an hour of history.
    const counts = cmp.stations >= stations.length * 0.8 ? { now: cmp.now, hourAgo: cmp.before, stations: cmp.stations } : null;
    return { health: h, counts, rates, rising, events: ev };
  } catch (e) {
    console.error("insights failed", e);
    return null;
  }
}

export async function getHistory(id: string, hours: number): Promise<Point[] | null> {
  const sql = getSql();
  if (!sql) return null;
  try {
    return await historyFor(sql, id, hours);
  } catch (e) {
    console.error("history failed", e);
    return null;
  }
}
