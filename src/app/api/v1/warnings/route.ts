import { NextResponse } from "next/server";
import { getWarnings } from "@/lib/data";

export const revalidate = 300;

/** GET /api/v1/warnings: active MET Malaysia warnings */
export async function GET() {
  const feed = await getWarnings();
  return NextResponse.json({
    source: feed.source,
    fetchedAt: feed.fetchedAt,
    notice: "Official warnings are issued by MET Malaysia. Data and information are subject to the Malaysian Government Open Data Terms of Use 1.0.",
    warnings: feed.items,
  });
}
