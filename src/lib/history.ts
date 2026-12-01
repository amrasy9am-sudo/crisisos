import type { Station, Status } from "./types";

/**
 * History store: every JPS reading, kept for RETENTION_DAYS.
 * Works against any Postgres through a one-method interface, so tests run on PGlite
 * and production runs on Supabase through postgres.js.
 */
export interface Sql {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

export const RETENTION_DAYS = 10;
/** Ingest runs closer together than this are skipped, so the endpoint can be called freely. */
export const MIN_INGEST_GAP_MINUTES = 10;

const CODE: Record<Status, number> = { unknown: 0, normal: 1, alert: 2, warning: 3, danger: 4 };
const FROM_CODE: Status[] = ["unknown", "normal", "alert", "warning", "danger"];
export const statusFromCode = (n: number): Status => FROM_CODE[n] ?? "unknown";
export const codeFromStatus = (s: Status): number => CODE[s];

/** "2026-12-01 21:45:00" Malaysia time -> ISO instant */
export function mytToIso(v: string): string {
  return v.replace(" ", "T") + "+08:00";
}

export interface IngestResult {
  skipped: boolean;
  reason?: string;
  stations: number;
  inserted: number;
  deleted?: number;
}

export async function ingest(sql: Sql, stations: Station[], source: string, now = new Date()): Promise<IngestResult> {
  const last = await sql.query<{ started_at: string | Date }>(
    `select started_at from crisisos.ingest_runs where error is null and source = 'live' order by started_at desc limit 1`,
  );
  if (source !== "live") {
    await sql.query(`insert into crisisos.ingest_runs (started_at, source, stations, inserted, error) values ($1, $2, 0, 0, $3)`, [
      now.toISOString(),
      source,
      "upstream unavailable, nothing stored",
    ]);
    return { skipped: true, reason: "upstream unavailable", stations: 0, inserted: 0 };
  }
  if (last[0]) {
    const ageMin = (now.getTime() - new Date(last[0].started_at).getTime()) / 60_000;
    if (ageMin < MIN_INGEST_GAP_MINUTES) return { skipped: true, reason: `last run ${ageMin.toFixed(1)} min ago`, stations: 0, inserted: 0 };
  }

  const rows = stations.filter((s) => s.updatedAt && s.level !== null);
  await sql.query(
    `insert into crisisos.stations (id, name, district, state, basin, lat, lon, normal, alert, warning, danger, updated_at)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::float8[], $7::float8[],
                          $8::real[], $9::real[], $10::real[], $11::real[]), (select $12::timestamptz)
     on conflict (id) do update set name = excluded.name, district = excluded.district, state = excluded.state,
       basin = excluded.basin, lat = coalesce(excluded.lat, crisisos.stations.lat), lon = coalesce(excluded.lon, crisisos.stations.lon),
       normal = excluded.normal, alert = excluded.alert, warning = excluded.warning, danger = excluded.danger,
       updated_at = excluded.updated_at`,
    [
      stations.map((s) => s.id),
      stations.map((s) => s.name),
      stations.map((s) => s.district),
      stations.map((s) => s.state),
      stations.map((s) => s.basin),
      stations.map((s) => s.lat),
      stations.map((s) => s.lon),
      stations.map((s) => s.thresholds.normal),
      stations.map((s) => s.thresholds.alert),
      stations.map((s) => s.thresholds.warning),
      stations.map((s) => s.thresholds.danger),
      now.toISOString(),
    ],
  );
  const ins = await sql.query<{ n: number | string }>(
    `with ins as (
       insert into crisisos.readings (station_id, observed_at, level, status)
       select * from unnest($1::text[], $2::timestamptz[], $3::real[], $4::smallint[])
       on conflict do nothing returning 1)
     select count(*)::int as n from ins`,
    [rows.map((s) => s.id), rows.map((s) => mytToIso(s.updatedAt!)), rows.map((s) => s.level), rows.map((s) => CODE[s.status])],
  );
  const inserted = Number(ins[0]?.n ?? 0);
  const del = await sql.query<{ n: number | string }>(
    `with d as (delete from crisisos.readings where observed_at < $1::timestamptz - make_interval(days => $2) returning 1)
     select count(*)::int as n from d`,
    [now.toISOString(), RETENTION_DAYS],
  );
  await sql.query(`delete from crisisos.ingest_runs where started_at < $1::timestamptz - interval '3 days'`, [now.toISOString()]);
  await sql.query(`insert into crisisos.ingest_runs (started_at, source, stations, inserted) values ($1, $2, $3, $4)`, [
    now.toISOString(),
    source,
    stations.length,
    inserted,
  ]);
  return { skipped: false, stations: stations.length, inserted, deleted: Number(del[0]?.n ?? 0) };
}

export interface Point {
  t: string; // ISO instant
  level: number | null;
  status: Status;
}

export async function historyFor(sql: Sql, id: string, hours: number, now = new Date()): Promise<Point[]> {
  const rows = await sql.query<{ t: string | Date; level: number | null; status: number }>(
    `select observed_at as t, level, status from crisisos.readings
      where station_id = $1 and observed_at >= $2::timestamptz - make_interval(hours => $3)
      order by observed_at`,
    [id, now.toISOString(), hours],
  );
  return rows.map((r) => ({ t: new Date(r.t).toISOString(), level: r.level === null ? null : Number(r.level), status: statusFromCode(Number(r.status)) }));
}

export interface Trend {
  id: string;
  /** metres per hour from a least-squares fit over the last 2 hours; null with fewer than 3 readings */
  ratePerHour: number | null;
  n: number;
}

export async function trends(sql: Sql, now = new Date()): Promise<Map<string, Trend>> {
  const rows = await sql.query<{ id: string; slope: number | null; n: number | string }>(
    `select station_id as id,
            regr_slope(level, extract(epoch from observed_at) / 3600.0) as slope,
            count(level) as n
       from crisisos.readings
      where observed_at >= $1::timestamptz - interval '2 hours' and observed_at <= $1::timestamptz and level is not null
      group by station_id`,
    [now.toISOString()],
  );
  const out = new Map<string, Trend>();
  for (const r of rows) {
    const n = Number(r.n);
    out.set(r.id, { id: r.id, n, ratePerHour: n >= 3 && r.slope !== null ? Number(r.slope) : null });
  }
  return out;
}

export type StatusCounts = Record<Status, number>;

/**
 * Status counts now and `minutesAgo` earlier, over the same set of gauges (those with a
 * reading in the 6 hours before both moments), so a growing store never looks like a surge.
 */
export async function countsCompared(sql: Sql, now: Date, minutesAgo: number): Promise<{ now: StatusCounts; before: StatusCounts; stations: number }> {
  const rows = await sql.query<{ when_: string; status: number; n: number | string }>(
    `with a as (
       select distinct on (station_id) station_id, status from crisisos.readings
        where observed_at <= $1::timestamptz and observed_at > $1::timestamptz - interval '6 hours'
        order by station_id, observed_at desc),
     b as (
       select distinct on (station_id) station_id, status from crisisos.readings
        where observed_at <= $1::timestamptz - make_interval(mins => $2)
          and observed_at > $1::timestamptz - make_interval(mins => $2) - interval '6 hours'
        order by station_id, observed_at desc),
     both_ as (select a.status as sa, b.status as sb from a join b using (station_id))
     select 'now' as when_, sa as status, count(*) as n from both_ group by sa
     union all
     select 'before', sb, count(*) from both_ group by sb`,
    [now.toISOString(), minutesAgo],
  );
  const empty = (): StatusCounts => ({ unknown: 0, normal: 0, alert: 0, warning: 0, danger: 0 });
  const out = { now: empty(), before: empty(), stations: 0 };
  for (const r of rows) {
    const k = statusFromCode(Number(r.status));
    if (r.when_ === "now") { out.now[k] += Number(r.n); out.stations += Number(r.n); } else out.before[k] += Number(r.n);
  }
  return out;
}

/** Each station's latest status as of `at`, ignoring readings older than 6 hours before it. */
export async function countsAt(sql: Sql, at: Date): Promise<StatusCounts> {
  const rows = await sql.query<{ status: number; n: number | string }>(
    `select status, count(*) as n from (
       select distinct on (station_id) station_id, status from crisisos.readings
        where observed_at <= $1::timestamptz and observed_at > $1::timestamptz - interval '6 hours'
        order by station_id, observed_at desc) latest
      group by status`,
    [at.toISOString()],
  );
  const c: StatusCounts = { unknown: 0, normal: 0, alert: 0, warning: 0, danger: 0 };
  for (const r of rows) c[statusFromCode(Number(r.status))] += Number(r.n);
  return c;
}

export interface StatusEvent {
  id: string;
  name: string;
  district: string | null;
  state: string | null;
  t: string;
  from: Status;
  to: Status;
  level: number | null;
}

/** Changes of status (into or out of alert, warning or danger) in the last `hours`. */
export async function events(sql: Sql, hours: number, now = new Date(), limit = 30): Promise<StatusEvent[]> {
  const rows = await sql.query<{
    id: string; name: string | null; district: string | null; state: string | null; t: string | Date; prev: number; status: number; level: number | null;
  }>(
    `select e.station_id as id, s.name, s.district, s.state, e.observed_at as t, e.prev, e.status, e.level
       from (
         select station_id, observed_at, level, status,
                lag(status) over (partition by station_id order by observed_at) as prev
           from crisisos.readings
          where observed_at >= $1::timestamptz - make_interval(hours => $2) - interval '1 hour'
            and observed_at <= $1::timestamptz
       ) e
       left join crisisos.stations s on s.id = e.station_id
      where e.prev is not null and e.prev <> e.status and e.prev > 0 and e.status > 0
        and greatest(e.prev, e.status) >= 2
        and e.observed_at >= $1::timestamptz - make_interval(hours => $2)
      order by e.observed_at desc
      limit $3`,
    [now.toISOString(), hours, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name ?? r.id,
    district: r.district,
    state: r.state,
    t: new Date(r.t).toISOString(),
    from: statusFromCode(Number(r.prev)),
    to: statusFromCode(Number(r.status)),
    level: r.level === null ? null : Number(r.level),
  }));
}

/** Hourly series (last reading in each hour) for several stations, for sparklines. */
export async function sparklines(sql: Sql, ids: string[], hours: number, now = new Date()): Promise<Map<string, (number | null)[]>> {
  const out = new Map<string, (number | null)[]>();
  if (ids.length === 0) return out;
  const rows = await sql.query<{ id: string; h: number | string; level: number | null }>(
    `select distinct on (station_id, h) station_id as id, h, level from (
       select station_id, level, observed_at,
              floor(extract(epoch from ($2::timestamptz - observed_at)) / 3600)::int as h
         from crisisos.readings
        where station_id = any($1::text[]) and observed_at > $2::timestamptz - make_interval(hours => $3)
          and observed_at <= $2::timestamptz
     ) x order by station_id, h, observed_at desc`,
    [ids, now.toISOString(), hours],
  );
  for (const id of ids) out.set(id, Array.from({ length: hours }, () => null));
  for (const r of rows) {
    const arr = out.get(r.id);
    const h = Number(r.h);
    if (arr && h >= 0 && h < hours) arr[hours - 1 - h] = r.level === null ? null : Number(r.level);
  }
  return out;
}

export interface Health {
  lastRun: string | null;
  firstReading: string | null;
  readings: number;
}

export async function health(sql: Sql): Promise<Health> {
  const [run] = await sql.query<{ t: string | Date | null }>(
    `select max(started_at) as t from crisisos.ingest_runs where error is null and source = 'live'`,
  );
  const [r] = await sql.query<{ first: string | Date | null; n: number | string }>(
    `select min(observed_at) as first, count(*) as n from crisisos.readings`,
  );
  return {
    lastRun: run?.t ? new Date(run.t).toISOString() : null,
    firstReading: r?.first ? new Date(r.first).toISOString() : null,
    readings: Number(r?.n ?? 0),
  };
}

/** Hours until the danger level at the current rate, if rising and under 24 h away. */
export function hoursToDanger(level: number | null, danger: number | null, ratePerHour: number | null): number | null {
  if (level === null || danger === null || ratePerHour === null) return null;
  if (level >= danger || ratePerHour < 0.005) return null;
  const h = (danger - level) / ratePerHour;
  return h <= 24 ? h : null;
}

/** Least-squares slope (m per hour) of the readings in the last `windowHours` before the newest one. */
export function rateFromPoints(points: Point[], windowHours = 2): number | null {
  const pts = points.filter((p) => p.level !== null);
  if (pts.length < 3) return null;
  const end = Date.parse(pts[pts.length - 1].t);
  const w = pts.filter((p) => Date.parse(p.t) >= end - windowHours * 3_600_000);
  if (w.length < 3) return null;
  const xs = w.map((p) => (Date.parse(p.t) - end) / 3_600_000);
  const ys = w.map((p) => p.level as number);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => { num += (x - mx) * (ys[i] - my); den += (x - mx) ** 2; });
  return den === 0 ? null : num / den;
}

/** Stations (from `ids`) with fewer than `min` readings in the last 72 hours, in the given order. */
export async function needingBackfill(sql: Sql, ids: string[], limit: number, min = 8, now = new Date()): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await sql.query<{ id: string; n: number | string }>(
    `select station_id as id, count(*) as n from crisisos.readings
      where station_id = any($1::text[]) and observed_at > $2::timestamptz - interval '72 hours'
      group by station_id`,
    [ids, now.toISOString()],
  );
  const tried = await sql.query<{ id: string }>(
    `select station_id as id from crisisos.backfill_attempts where station_id = any($1::text[]) and at > $2::timestamptz - interval '24 hours'`,
    [ids, now.toISOString()],
  );
  const have = new Map(rows.map((r) => [r.id, Number(r.n)]));
  const skip = new Set(tried.map((r) => r.id));
  return ids.filter((id) => (have.get(id) ?? 0) < min && !skip.has(id)).slice(0, limit);
}

export async function markBackfilled(sql: Sql, ids: string[], now = new Date()): Promise<void> {
  if (ids.length === 0) return;
  await sql.query(
    `insert into crisisos.backfill_attempts (station_id, at) select unnest($1::text[]), $2::timestamptz
     on conflict (station_id) do update set at = excluded.at`,
    [ids, now.toISOString()],
  );
}

/** Insert past readings (from JPS's 7-day series) for one station; status from its thresholds. */
export async function insertSeries(
  sql: Sql,
  station: Pick<Station, "id" | "thresholds">,
  points: { t: string; level: number }[],
  sinceHours = 72,
  now = new Date(),
): Promise<number> {
  const since = now.getTime() - sinceHours * 3_600_000;
  const pts = points.filter((p) => Date.parse(p.t) >= since);
  if (pts.length === 0) return 0;
  const { statusFromThresholds } = await import("./parse");
  const rows = await sql.query<{ n: number | string }>(
    `with ins as (
       insert into crisisos.readings (station_id, observed_at, level, status)
       select $1, * from unnest($2::timestamptz[], $3::real[], $4::smallint[])
       on conflict do nothing returning 1)
     select count(*)::int as n from ins`,
    [station.id, pts.map((p) => p.t), pts.map((p) => p.level), pts.map((p) => CODE[statusFromThresholds(p.level, station.thresholds)])],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function lastRunOf(sql: Sql, source: string): Promise<Date | null> {
  const r = await sql.query<{ t: string | Date | null }>(`select max(started_at) as t from crisisos.ingest_runs where source = $1`, [source]);
  return r[0]?.t ? new Date(r[0].t) : null;
}

export async function logRun(sql: Sql, source: string, stations: number, inserted: number, error: string | null = null, now = new Date()) {
  await sql.query(`insert into crisisos.ingest_runs (started_at, source, stations, inserted, error) values ($1, $2, $3, $4, $5)`, [
    now.toISOString(), source, stations, inserted, error,
  ]);
}

/**
 * True when an hourly 24-hour series swings up and down like a tide (estuary gauges rise
 * and fall about a metre twice a day). Such gauges are left out of "fastest rising".
 */
export function looksTidal(hourly: (number | null)[], minRange = 0.3, minStep = 0.03): boolean {
  const v = hourly.filter((x): x is number => x !== null);
  if (v.length < 12) return false;
  if (Math.max(...v) - Math.min(...v) < minRange) return false;
  let dir = 0;
  let reversals = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    if (Math.abs(d) < minStep) continue;
    const s = Math.sign(d);
    if (dir !== 0 && s !== dir) reversals++;
    dir = s;
  }
  return reversals >= 3;
}
