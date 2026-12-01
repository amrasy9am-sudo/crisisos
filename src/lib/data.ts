import "server-only";
import { parseStation, parseWarning } from "./parse";
import { STATE_CODES, parseSeries, parseStateTable, seriesUrl, stateUrl, type SeriesPoint } from "./infobanjir";
import type { Feed, Station, Warning } from "./types";
import sampleStations from "../../data/sample-flood-warning.json";
import sampleWarnings from "../../data/sample-weather-warning.json";

const BASE = "https://api.data.gov.my";
/** Cache upstream responses for 5 minutes. JPS telemetry updates roughly every 15 minutes.
 * MET warnings come from api.data.gov.my; river levels from Public InfoBanjir (see infobanjir.ts). */
const REVALIDATE_SECONDS = 300;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    next: { revalidate: REVALIDATE_SECONDS },
    headers: { accept: "application/json", "user-agent": "CrisisOS-demo (github.com/amrasy9am-sudo/crisisos)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${url} responded ${res.status}`);
  return res.json();
}

function rows(body: unknown): Record<string, unknown>[] {
  if (Array.isArray(body)) return body as Record<string, unknown>[];
  if (body && typeof body === "object" && Array.isArray((body as { data?: unknown }).data)) {
    return (body as { data: Record<string, unknown>[] }).data;
  }
  return [];
}

function dedupe(list: Station[]): Station[] {
  const byId = new Map<string, Station>();
  for (const s of list) {
    const prev = byId.get(s.id);
    if (!prev || (s.updatedAt ?? "") > (prev.updatedAt ?? "")) byId.set(s.id, s);
  }
  return [...byId.values()];
}

/** Current Malaysia time as "YYYY-MM-DD HH:mm:00". */
function nowMyt(): string {
  const d = new Date(Date.now() + 8 * 3_600_000);
  return d.toISOString().slice(0, 16).replace("T", " ") + ":00";
}

/**
 * The bundled sample is illustrative (it is labelled "Data contoh" everywhere it shows),
 * so its readings are stamped with the current time to keep the demo usable offline.
 */
function sampleStations_(): Station[] {
  const at = nowMyt();
  return dedupe(rows(sampleStations).map(parseStation).filter(Boolean) as Station[]).map((s) => ({ ...s, updatedAt: at }));
}

async function getText(url: string, fresh = false): Promise<string> {
  const res = await fetch(url, {
    ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: REVALIDATE_SECONDS } }),
    headers: { accept: "text/html", "user-agent": "CrisisOS-demo (github.com/amrasy9am-sudo/crisisos)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`${url} responded ${res.status}`);
  return res.text();
}

/** Live JPS river levels from Public InfoBanjir, one request per state, cached 5 minutes. */
export async function getStations(opts: { fresh?: boolean } = {}): Promise<Feed<Station>> {
  const fetchedAt = new Date().toISOString();
  if (process.env.CRISISOS_FORCE_SAMPLE === "1") {
    return { items: sampleStations_(), source: "sample", fetchedAt };
  }
  const codes = Object.keys(STATE_CODES);
  const results = await Promise.allSettled(codes.map(async (c) => parseStateTable(await getText(stateUrl(c), opts.fresh), c)));
  const items = dedupe(results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])));
  const failed = results.filter((r) => r.status === "rejected").length;
  // Several states failing usually means the source is down or blocking us: use the sample.
  if (items.length < 100 || failed > 4) {
    const first = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    return {
      items: sampleStations_(),
      source: "sample",
      fetchedAt,
      error: `Public InfoBanjir unavailable (${failed}/${codes.length} states failed${first ? `: ${String(first.reason?.message ?? first.reason)}` : ""})`,
    };
  }
  return { items, source: "live", fetchedAt, ...(failed ? { error: `${failed} state table(s) could not be read` } : {}) };
}

/**
 * MET publishes "Tiada Nasihat" (no cyclone advisory) records and sometimes the same
 * warning twice with different validity windows. Drop the former, keep one of each text.
 */
export function activeWarnings(list: Warning[], now: number): Warning[] {
  const isNotice = (w: Warning) => /^(tiada nasihat|no advisory)/i.test(w.titleMs.trim()) || /^(tiada nasihat|no advisory)/i.test(w.titleEn.trim());
  const valid = (w: Warning) => !w.validTo || Date.parse(w.validTo + (/Z|[+-]\d\d:\d\d$/.test(w.validTo) ? "" : "+08:00")) > now;
  const seen = new Map<string, Warning>();
  for (const w of list.filter((x) => valid(x) && !isNotice(x))) {
    const key = `${w.titleMs}|${w.textMs || w.textEn}`;
    const prev = seen.get(key);
    if (!prev || (w.validTo ?? "") > (prev.validTo ?? "")) seen.set(key, w);
  }
  return [...seen.values()].sort((a, b) => b.issued.localeCompare(a.issued));
}

/** Active MET warnings: valid_to in the future, newest first. */
export async function getWarnings(): Promise<Feed<Warning>> {
  const fetchedAt = new Date().toISOString();
  const active = (list: Warning[]) => activeWarnings(list, Date.now());
  if (process.env.CRISISOS_FORCE_SAMPLE === "1") {
    return { items: rows(sampleWarnings).map(parseWarning), source: "sample", fetchedAt };
  }
  try {
    const body = await getJson(`${BASE}/weather/warning?sort=-warning_issue__issued&limit=50`);
    return { items: active(rows(body).map(parseWarning)), source: "live", fetchedAt };
  } catch (e) {
    return {
      items: rows(sampleWarnings).map(parseWarning),
      source: "sample",
      fetchedAt,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/** JPS's own 7-day series for one gauge, thinned to 15 minutes. Cached 15 minutes. Null on failure. */
export async function getSeries(id: string): Promise<SeriesPoint[] | null> {
  try {
    const res = await fetch(seriesUrl(id), {
      next: { revalidate: 900 },
      headers: { accept: "application/json", "user-agent": "CrisisOS-demo (github.com/amrasy9am-sudo/crisisos)" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const pts = parseSeries(JSON.parse(await res.text()), 15);
    return pts.length ? pts : null;
  } catch {
    return null;
  }
}
