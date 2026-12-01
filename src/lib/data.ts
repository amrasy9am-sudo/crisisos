import "server-only";
import { parseStation, parseWarning } from "./parse";
import type { Feed, Station, Warning } from "./types";
import sampleStations from "../../data/sample-flood-warning.json";
import sampleWarnings from "../../data/sample-weather-warning.json";

const BASE = "https://api.data.gov.my";
/** Cache upstream responses for 5 minutes. JPS telemetry updates roughly every 15 minutes. */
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

export async function getStations(): Promise<Feed<Station>> {
  const fetchedAt = new Date().toISOString();
  if (process.env.CRISISOS_FORCE_SAMPLE === "1") {
    return { items: dedupe(rows(sampleStations).map(parseStation).filter(Boolean) as Station[]), source: "sample", fetchedAt };
  }
  try {
    const body = await getJson(`${BASE}/flood-warning?limit=3000`);
    const items = dedupe(rows(body).map(parseStation).filter(Boolean) as Station[]);
    if (items.length === 0) throw new Error("flood-warning returned no usable stations");
    return { items, source: "live", fetchedAt };
  } catch (e) {
    return {
      items: dedupe(rows(sampleStations).map(parseStation).filter(Boolean) as Station[]),
      source: "sample",
      fetchedAt,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/** Active MET warnings: valid_to in the future, newest first. */
export async function getWarnings(): Promise<Feed<Warning>> {
  const fetchedAt = new Date().toISOString();
  const active = (list: Warning[]) => {
    const now = Date.now();
    return list
      .filter((w) => !w.validTo || Date.parse(w.validTo + (w.validTo.endsWith("Z") ? "" : "+08:00")) > now)
      .sort((a, b) => b.issued.localeCompare(a.issued));
  };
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
