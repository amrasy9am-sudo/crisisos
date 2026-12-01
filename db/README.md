# Database

The schema lives in `src/lib/schema.ts` and is applied automatically (idempotent) by `/api/ingest`.
In production the same endpoint also registers a pg_cron job on Supabase that calls it every 15 minutes.
`schedule.sql` is the manual equivalent, if you ever need to set the schedule by hand.
