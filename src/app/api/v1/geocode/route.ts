import { NextResponse } from "next/server";
import { z } from "zod";
import { allow, clientKey } from "@/lib/ratelimit";
import { parseNominatim, type GeoPlace } from "@/lib/geocode";

const Query = z.object({ q: z.string().trim().min(2).max(80) });

/**
 * GET /api/v1/geocode?q=Kampung Lemal: find a place in Malaysia.
 * Uses OpenStreetMap Nominatim on explicit search only (no autocomplete), cached for a day,
 * as its usage policy asks. Place data © OpenStreetMap contributors, ODbL.
 */
export async function GET(req: Request) {
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_QUERY", message: "q must be 2 to 80 characters" } }, { status: 400 });
  }
  if (!allow(`geo:${clientKey(req)}`, 30, 10 * 60_000)) {
    return NextResponse.json({ error: { code: "RATE_LIMITED", message: "Too many searches, try again in a few minutes" } }, { status: 429 });
  }
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: parsed.data.q,
    countrycodes: "my",
    format: "jsonv2",
    addressdetails: "1",
    limit: "6",
    "accept-language": "ms,en",
  }).toString();
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "CrisisOS-demo/1.0 (https://github.com/amrasy9am-sudo/crisisos)", accept: "application/json" },
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`nominatim ${res.status}`);
    const body = (await res.json()) as Record<string, unknown>[];
    const seen = new Set<string>();
    const places: GeoPlace[] = [];
    for (const r of Array.isArray(body) ? body : []) {
      const p = parseNominatim(r);
      if (p && !seen.has(p.name)) {
        seen.add(p.name);
        places.push(p);
      }
    }
    return NextResponse.json({ places, attribution: "© OpenStreetMap contributors" });
  } catch {
    return NextResponse.json({ error: { code: "UPSTREAM", message: "Place search is unavailable right now" } }, { status: 502 });
  }
}
