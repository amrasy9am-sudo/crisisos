import { NextResponse } from "next/server";
import { getStations } from "@/lib/data";
import { STATUS_ORDER } from "@/lib/types";

export const revalidate = 300;

/** GET /api/v1/stations?state=Kelantan&status=danger */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state")?.toLowerCase();
  const status = url.searchParams.get("status")?.toLowerCase();
  const feed = await getStations();
  let items = feed.items;
  if (state) items = items.filter((s) => s.state.toLowerCase().includes(state));
  if (status) items = items.filter((s) => s.status === status);
  items = [...items].sort((a, b) => STATUS_ORDER[b.status] - STATUS_ORDER[a.status]);
  return NextResponse.json({
    source: feed.source,
    fetchedAt: feed.fetchedAt,
    notice: "Demonstration project, not an official warning. River levels: Public InfoBanjir, Department of Irrigation and Drainage (JPS) Malaysia. Station coordinates: data.gov.my, subject to the Malaysian Government Open Data Terms of Use 1.0.",
    count: items.length,
    stations: items,
  });
}
