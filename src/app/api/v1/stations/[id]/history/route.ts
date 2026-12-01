import { NextResponse } from "next/server";
import { z } from "zod";
import { getHistory } from "@/lib/insights";
import { getSeries } from "@/lib/data";

const Query = z.object({ hours: z.coerce.number().int().min(1).max(240).default(24) });

/** GET /api/v1/stations/:id/history?hours=24: stored readings for one gauge, oldest first */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: { code: "BAD_HOURS", message: "hours must be 1 to 240" } }, { status: 400 });
  const sid = decodeURIComponent(id);
  const since = Date.now() - parsed.data.hours * 3_600_000;
  // JPS's own 7-day series is the most complete; our stored readings are the fallback.
  const series = parsed.data.hours <= 168 ? await getSeries(sid) : null;
  const points = series
    ? series.filter((p) => Date.parse(p.t) >= since).map((p) => ({ t: new Date(p.t).toISOString(), level: p.level }))
    : await getHistory(sid, parsed.data.hours);
  if (points === null) return NextResponse.json({ error: { code: "NO_HISTORY", message: "History store is not available" } }, { status: 503 });
  return NextResponse.json(
    { id: sid, hours: parsed.data.hours, source: series ? "jps-7day" : "crisisos-history", points },
    { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
