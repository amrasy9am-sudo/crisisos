# ADR 001: TypeScript for the app, Python for model training

- Status: accepted, 1 December 2026

## Context
CrisisOS needs interactive maps in the browser, data refreshed every 15 minutes, geospatial queries, forecast models and a language-model assistant. The demo must run on Vercel at close to zero cost and be maintainable by a small team.

## Decision
- TypeScript (Next.js on Node.js) for the web app, the REST API and the assistant.
- Python for training forecast models (Phase 2), exported to ONNX and run from the TypeScript backend.
- PostgreSQL + PostGIS as the single source of truth (Phase 2).

## Options considered
| Option | Strengths | Weaknesses for CrisisOS |
|---|---|---|
| TypeScript + Python (chosen) | One language for browser and server; best ecosystem for maps, real-time UI and AI; first-class on Vercel | Two languages to maintain |
| Java (Spring Boot) | Very stable and strongly typed; proven in large enterprise and government | Cannot run on Vercel; slower to build a solo demo; frontend still needs JavaScript |
| PHP (Laravel) | Fast for business sites and admin systems; cheap hosting | Weak fit for real-time maps, streaming AI and geospatial work |

## Consequences
The REST API and database are language-neutral, so a future backend could be rewritten in another language behind the same API.
