import { NextResponse } from "next/server";
import { z } from "zod";
import { getStations } from "@/lib/data";
import { riskAt } from "@/lib/geo";

const Query = z.object({
  lat: z.coerce.number().min(0.5).max(8),
  lon: z.coerce.number().min(99).max(120),
});

/** GET /api/v1/risk?lat=6.04&lon=102.14: indicative risk from the nearest JPS gauges */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = Query.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_LOCATION", message: "lat and lon must be a point inside Malaysia" } }, { status: 400 });
  }
  const feed = await getStations();
  const r = riskAt(feed.items, parsed.data);
  return NextResponse.json({
    source: feed.source,
    fetchedAt: feed.fetchedAt,
    notice: "Indicative risk from the nearest river gauges. Not an official warning and not a household flood model.",
    risk: r.level,
    reason: r.reason,
    reason_ms: r.reasonMs,
    nearby: r.nearby.map((s) => ({ id: s.id, name: s.name, district: s.district, state: s.state, km: Number(s.km.toFixed(2)), level: s.level, status: s.status, updatedAt: s.updatedAt })),
  });
}
