/** Database schema, applied idempotently by the ingest endpoint before each run. Single source of truth for the schema. */
export const SCHEMA_SQL = `
-- CrisisOS history store. Kept in its own schema so Supabase's public REST API never exposes it;
-- RLS is enabled with no policies as a second lock. The app connects as the database owner.
create schema if not exists crisisos;

create table if not exists crisisos.stations (
  id          text primary key,
  name        text not null,
  district    text,
  state       text,
  basin       text,
  lat         double precision,
  lon         double precision,
  normal      real,
  alert       real,
  warning     real,
  danger      real,
  updated_at  timestamptz not null default now()
);

-- One row per JPS reading (about every 15 minutes per gauge).
-- status: 0 unknown, 1 normal, 2 alert, 3 warning, 4 danger
create table if not exists crisisos.readings (
  station_id   text not null,
  observed_at  timestamptz not null,
  level        real,
  status       smallint not null,
  primary key (station_id, observed_at)
);
create index if not exists readings_observed_at_idx on crisisos.readings (observed_at);

create table if not exists crisisos.ingest_runs (
  id          bigserial primary key,
  started_at  timestamptz not null default now(),
  source      text,
  stations    integer,
  inserted    integer,
  error       text
);

-- Gauges already backfilled from JPS's 7-day series (so gauges with no series are not retried every run).
create table if not exists crisisos.backfill_attempts (
  station_id  text primary key,
  at          timestamptz not null
);

alter table crisisos.backfill_attempts enable row level security;
alter table crisisos.stations    enable row level security;
alter table crisisos.readings    enable row level security;
alter table crisisos.ingest_runs enable row level security;
`;
