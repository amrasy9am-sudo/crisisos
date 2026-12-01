import { NextResponse } from "next/server";
import { getSql, migrate } from "@/lib/db";
import { health } from "@/lib/history";

export const dynamic = "force-dynamic";

/** GET /api/health: is the history store filling up, and is the 15-minute schedule running? */
export async function GET() {
  const sql = getSql();
  if (!sql) return NextResponse.json({ database: false });
  const out: Record<string, unknown> = { database: true };
  try {
    await migrate(sql);
    out.history = await health(sql);
    out.recentRuns = await sql.query(
      `select started_at, source, stations, inserted, error from crisisos.ingest_runs order by started_at desc limit 6`,
    );
  } catch (e) {
    out.historyError = e instanceof Error ? e.message : String(e);
  }
  try {
    out.schedule = await sql.query(`select jobname, schedule, active from cron.job where jobname = 'crisisos-ingest'`);
    out.scheduleRuns = await sql.query(
      `select d.status, d.return_message, d.start_time from cron.job_run_details d
         join cron.job j on j.jobid = d.jobid where j.jobname = 'crisisos-ingest'
        order by d.start_time desc limit 5`,
    );
    out.httpCalls = await sql.query(`select status_code, error_msg, created from net._http_response order by created desc limit 5`);
  } catch (e) {
    out.scheduleError = e instanceof Error ? e.message : String(e);
  }
  return NextResponse.json(out);
}
