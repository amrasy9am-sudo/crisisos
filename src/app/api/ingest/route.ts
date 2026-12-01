import { NextResponse } from "next/server";
import { getStations } from "@/lib/data";
import { ensureSchedule, getSql, migrate } from "@/lib/db";
import { ingest } from "@/lib/history";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/ingest: store the latest JPS readings in the history database.
 * Called every 15 minutes by pg_cron on Supabase (and daily by Vercel Cron as a backup).
 * Safe to call by anyone: it is idempotent and skips runs less than 10 minutes apart.
 */
export async function GET() {
  const sql = getSql();
  if (!sql) return NextResponse.json({ error: { code: "NO_DATABASE", message: "POSTGRES_URL is not set" } }, { status: 503 });
  try {
    await migrate(sql);
    const feed = await getStations({ fresh: true });
    const result = await ingest(sql, feed.items, feed.source);
    const schedule = result.skipped ? undefined : await ensureSchedule(sql);
    return NextResponse.json({ ...result, source: feed.source, upstreamError: feed.error, schedule });
  } catch (e) {
    return NextResponse.json({ error: { code: "INGEST_FAILED", message: e instanceof Error ? e.message : String(e) } }, { status: 500 });
  }
}
