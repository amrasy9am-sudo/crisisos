import "server-only";
import postgres from "postgres";
import type { Sql } from "./history";
import { SCHEMA_SQL } from "./schema";

let client: ReturnType<typeof postgres> | null = null;

/** Drop driver-specific query parameters (Supabase adds a few) and keep sslmode. */
function cleanUrl(raw: string): string {
  const u = new URL(raw);
  for (const k of [...u.searchParams.keys()]) if (k !== "sslmode") u.searchParams.delete(k);
  return u.toString();
}

/** Null when no database is configured: history features then hide themselves. */
export function getSql(): Sql | null {
  const url = process.env.POSTGRES_URL;
  if (!url) return null;
  if (!client) {
    client = postgres(cleanUrl(url), {
      prepare: false, // Supabase pooler runs in transaction mode
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: "require",
    });
  }
  const c = client;
  return { query: async (text, params = []) => (await c.unsafe(text, params as never[])) as never };
}

let migrated = false;

export async function migrate(sql: Sql): Promise<void> {
  if (migrated) return;
  await sql.query(SCHEMA_SQL);
  migrated = true;
}

/**
 * Make sure Supabase calls the ingest endpoint every 15 minutes (pg_cron + pg_net).
 * Production only, idempotent. Returns a note for the response.
 */
export async function ensureSchedule(sql: Sql): Promise<string> {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV !== "production" || !host) return "schedule: not production";
  const target = `https://${host}/api/ingest`;
  try {
    await sql.query(`create extension if not exists pg_cron`);
    await sql.query(`create extension if not exists pg_net`);
    const jobs = await sql.query<{ command: string }>(`select command from cron.job where jobname = 'crisisos-ingest'`);
    if (jobs[0]?.command.includes(target)) return "schedule: ok";
    if (jobs.length) await sql.query(`select cron.unschedule('crisisos-ingest')`);
    await sql.query(
      `select cron.schedule('crisisos-ingest', '*/15 * * * *', $1)`,
      [`select net.http_get(url := '${target}', timeout_milliseconds := 30000)`],
    );
    return "schedule: created";
  } catch (e) {
    return `schedule: failed (${e instanceof Error ? e.message : String(e)})`;
  }
}
