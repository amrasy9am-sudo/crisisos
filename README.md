# CrisisOS Malaysia

**Flood information for Malaysia, built on live open data from JPS and MET Malaysia.**
Check whether your area is at risk, see every river gauge on one map, and ask questions in your own dialect.

> **Demonstration project, not an official warning service.** Follow JPS (Public InfoBanjir), MET Malaysia (myCuaca) and NADMA (Portal Bencana). Emergency: **999**.

**Live demo:** _https://crisisos.vercel.app_ (replace with your Vercel URL after deploying)

![Peta sungai: national river map](docs/screenshots/command.png)

## What it does (Phase 1)

| Page | What you can do |
|---|---|
| **Peta sungai** (`/command`) | Every JPS river gauge on a zoomable map of Malaysia, coloured by official threshold status; sortable table; staff-gauge view of each station; active MET Malaysia warnings |
| **Semak rumah saya** (`/check`) | Type a village or town, or use GPS. Get an indicative risk level from the nearest gauges within 25 km, with the reason shown |
| **Tanya CrisisOS** (`/tanya`) | Ask anything about floods in Malay, English or dialect (Kelantan, Terengganu, northern, SMS short forms). Answers are built from live data with source and time; emergencies always get 999 |
| **Stesen** (`/stations/[id]`) | Current level, change, rainfall, JPS thresholds and nearby gauges |
| **Open API** | `GET /api/v1/stations`, `GET /api/v1/warnings`, `GET /api/v1/risk?lat=&lon=`, `POST /api/tanya` |
| **Telegram bot** | Optional webhook at `/api/telegram` for the same assistant |

| Check my home | Tanya CrisisOS |
|---|---|
| ![Check my home](docs/screenshots/check.png) | ![Tanya CrisisOS](docs/screenshots/tanya.png) |

## How it works

```
data.gov.my  ──►  /lib/data.ts  ──►  parse.ts (normalise, thresholds → status)
 (JPS, MET)        5-min cache            │
     ✗ unreachable → bundled sample,      ▼
       clearly labelled              Server Components (map, tables, station pages)
                                     /api/v1/*  (REST, Zod-validated)
                                     /api/tanya ─► normalise dialect ─► find place ─► live-data tools ─► answer
                                                    (rule-based fallback when no AI key)
```

- **Next.js 15 (App Router) + TypeScript**, deployed on **Vercel**. Pages are statically rendered and revalidated every 5 minutes.
- **Map:** custom SVG renderer with `d3-geo` and `d3-zoom`, Natural Earth coastlines. No map-tile service or API key needed.
- **Status:** computed from each gauge's own JPS alert, warning and danger levels; falls back to the JPS indicator text.
- **Risk at a point:** the most severe gauge within 25 km decides it; danger or warning within 10 km is "high". Simple on purpose and explained on the page. It is not a household flood model.
- **Tanya CrisisOS:** a dialect lexicon and gazetteer understand the question; with `ANTHROPIC_API_KEY` set, a language model answers using read-only tools (`find_place`, `risk_at`, `gauges_in_state`, `active_warnings`, `nearest_gauges`) via the Vercel AI SDK. Without a key, or if the model fails, a rule-based engine answers from the same data. Emergencies bypass the model entirely.
- **Resilience:** if data.gov.my is down, the app shows a bundled sample with a visible "sample data" notice instead of breaking.

## Quality

- **38 unit tests** (Vitest): data parsing, threshold logic, distance and risk, dialect normalisation, emergency detection, intent, place lookup and the answer engine.
- **Dialect evaluation:** `npm run eval:tanya` checks intent and place understanding on a set of real-style questions in Kelantan, Terengganu and northern dialect, SMS short forms and English. The current set has 30 questions and was used during development, so its score is optimistic; the next step is a held-out set of 200.
- **CI:** type check, lint, tests, dialect evaluation and build run on every push (GitHub Actions).
- **Security headers**, input validation with Zod, per-client rate limiting on the assistant.

## Run locally

```bash
git clone https://github.com/amrasy9am-sudo/crisisos.git
cd crisisos
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY for AI answers
npm run dev                  # http://localhost:3000
```

Other scripts: `npm test`, `npm run eval:tanya`, `npm run typecheck`, `npm run lint`, `npm run build`.
Set `CRISISOS_FORCE_SAMPLE=1` to demo without internet.

## Deploy on Vercel

1. Import this repository at [vercel.com/new](https://vercel.com/new). No settings need changing.
2. Optional environment variables: `ANTHROPIC_API_KEY` (AI answers), `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` (Telegram bot).
3. For the Telegram bot, after deploying, open once:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<your-domain>/api/telegram&secret_token=<SECRET>`

## Roadmap

- **Phase 1 (this release):** live map, station pages, check my home, Tanya CrisisOS, open API, Telegram bot.
- **Phase 2:** store every 15-minute reading (Supabase Postgres + PostGIS), 72-hour hydrographs, FloodCast forecasts, flood twin for Pasir Mas, "water line at your door", 2014 replay, 200-question held-out dialect evaluation.
- **Phase 3:** evacuation planner, alert center with two-person approval, accuracy scoreboard, after-action review.

The full product proposal (53 pages) describes all modules, architecture and the delivery plan.

## Data and licences

- River levels and rainfall: JPS via `api.data.gov.my/flood-warning`.
- Weather warnings: MET Malaysia via `api.data.gov.my/weather/warning`.
- "Data and information are subject to the Malaysian Government Open Data Terms of Use 1.0." No government logos are used, and nothing here implies endorsement by any agency.
- Coastlines: Natural Earth (public domain) via `world-atlas`.
- Code: MIT licence.

## Author

**Mohamad Amirul Asyraf**: design, development and documentation. Built with AI-assisted engineering; every part of the code is documented and tested.
