import { NextResponse } from "next/server";
import { z } from "zod";
import { getHistory } from "@/lib/insights";

const Query = z.object({ hours: z.coerce.number().int().min(1).max(240).default(24) });

/** GET /api/v1/stations/:id/history?hours=24: stored readings for one gauge, oldest first */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: { code: "BAD_HOURS", message: "hours must be 1 to 240" } }, { status: 400 });
  const points = await getHistory(decodeURIComponent(id), parsed.data.hours);
  if (points === null) return NextResponse.json({ error: { code: "NO_HISTORY", message: "History store is not available" } }, { status: 503 });
  return NextResponse.json(
    { id, hours: parsed.data.hours, points },
    { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
