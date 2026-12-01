import { NextResponse } from "next/server";
import { getSeries, getStations } from "@/lib/data";
import { ensureSchedule, getSql, migrate } from "@/lib/db";
import { ingest, insertSeries, lastRunOf, logRun, markBackfilled, needingBackfill } from "@/lib/history";
import { STATUS_ORDER } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Gauges backfilled per call, and the minimum gap between backfill batches (gentle on JPS). */
const BACKFILL_BATCH = 100;
const BACKFILL_GAP_MS = 60_000;

/**
 * GET /api/ingest: store the latest JPS readings in the history database.
 * Called every 15 minutes by pg_cron on Supabase (and daily by Vercel Cron as a backup).
 * Safe to call by anyone: it is idempotent, skips runs less than 10 minutes apart and
 * backfills at most 100 gauges a minute from JPS's 7-day series.
 */
export async function GET() {
  const sql = getSql();
  if (!sql) return NextResponse.json({ error: { code: "NO_DATABASE", message: "POSTGRES_URL is not set" } }, { status: 503 });
  try {
    await migrate(sql);
    const feed = await getStations({ fresh: true });
    const result = await ingest(sql, feed.items, feed.source);
    const schedule = result.skipped ? undefined : await ensureSchedule(sql);

    let backfill: { stations: number; inserted: number } | { skipped: string } = { skipped: "not needed" };
    if (feed.source === "live") {
      const last = await lastRunOf(sql, "backfill");
      if (last && Date.now() - last.getTime() < BACKFILL_GAP_MS) {
        backfill = { skipped: "last batch under a minute ago" };
      } else {
        // Flagged gauges first, so the dashboard is useful soonest.
        const ordered = [...feed.items].sort((a, b) => STATUS_ORDER[b.status] - STATUS_ORDER[a.status]);
        const ids = await needingBackfill(sql, ordered.map((s) => s.id), BACKFILL_BATCH);
        if (ids.length) {
          const byId = new Map(feed.items.map((s) => [s.id, s]));
          let inserted = 0;
          for (let i = 0; i < ids.length; i += 10) {
            const chunk = ids.slice(i, i + 10);
            const series = await Promise.all(chunk.map((id) => getSeries(id)));
            for (let j = 0; j < chunk.length; j++) {
              if (series[j]) inserted += await insertSeries(sql, byId.get(chunk[j])!, series[j]!);
            }
          }
          await markBackfilled(sql, ids);
          await logRun(sql, "backfill", ids.length, inserted);
          backfill = { stations: ids.length, inserted };
        }
      }
    }
    return NextResponse.json({ ...result, source: feed.source, upstreamError: feed.error, schedule, backfill });
  } catch (e) {
    return NextResponse.json({ error: { code: "INGEST_FAILED", message: e instanceof Error ? e.message : String(e) } }, { status: 500 });
  }
}
