-- Run once in the Supabase SQL editor after the first deploy.
-- Calls the ingest endpoint every 15 minutes. The endpoint is idempotent and throttles itself,
-- so it needs no secret: extra calls do nothing.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'crisisos-ingest';
select cron.schedule(
  'crisisos-ingest',
  '*/15 * * * *',
  $$ select net.http_get(url := 'https://crisisos-ashy.vercel.app/api/ingest', timeout_milliseconds := 30000) $$
);
