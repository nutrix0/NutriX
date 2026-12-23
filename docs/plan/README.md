# NutriX: Architecture & Delivery Plan (v0.1, for review)

> Status: **Plan accepted with changes (2026-12-22)**: name NutriX, premium at ₹29/month, backend in a separate repo. Phase 1 (backend) in progress.
> Date: 2026-12-22 · Product name: **NutriX** · Backend code: `github.com/nutrix0/NutriX_Backend` (separate repo)

This folder holds the initial architecture and planning package for NutriX, an AI-powered fitness and nutrition platform built first for adult users (18+) in India.

| #   | Document                                                        | What it covers                                                  |
| --- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| 01  | [Requirements analysis](01-requirements-analysis.md)            | Scope, assumptions, gaps found in the brief, MVP cut            |
| 02  | [System architecture](02-system-architecture.md)                | Components, data flow, auth, offline, deployment topology       |
| 03  | [Database design](03-database-design.md)                        | MongoDB collections, fields, indexes, migrations                |
| 04  | [API design](04-api-design.md)                                  | REST conventions and the full endpoint list                     |
| 05  | [AI architecture](05-ai-architecture.md)                        | Provider layer, pipelines, validation, quotas, cost control     |
| 06  | [Safety, privacy & compliance](06-safety-privacy-compliance.md) | Medical safety engine, DPDP, consent, Play/ads policy           |
| 07  | [Folder structure](07-folder-structure.md)                      | Monorepo layout                                                 |
| 08  | [Roadmap](08-roadmap.md)                                        | 11 phases, deliverables, exit criteria, estimates               |
| 09  | [Risks & costs](09-risks-and-costs.md)                          | Technical/business risks, infra + AI cost model, unit economics |

## The decisions that shape everything else

1. **Modular monolith, not microservices.** One Express API process and one worker process, both built from the same `apps/api` codebase and split into domain modules. A small team cannot run 15 services. Module boundaries are drawn so a module can be pulled out later if it needs to be.
2. **"AI selects, the engine computes, the validator gates."** The LLM never produces calorie or macro numbers that we trust. It picks foods and exercises **by ID** from our curated databases and chooses portions and sets. Deterministic TypeScript code (`packages/fitness-engine`) computes every number, and a rules validator rejects unsafe or invalid plans before anything is saved or shown.
3. **A deterministic safety engine runs before the AI.** Health screening, contraindications, calorie floors and volume caps are plain code with tests, not prompt instructions. The AI only ever sees a candidate set that has already been filtered for safety.
4. **Shared contracts.** Zod schemas in the backend define every request, response and AI output. The backend generates an OpenAPI spec from them, and mobile/web/admin generate typed clients from that spec (the backend is in its own repo, so the clients can't import its schemas).
5. **Offline-first mobile workout logging.** Gyms in India often have poor signal. Workout sessions, water and food logs queue locally and sync with idempotency keys.
6. **The server is the single source of truth for entitlements.** Google Play (RTDN) and Razorpay (webhooks) events feed one entitlement service. Clients never decide on their own whether a user is premium.
7. **Health data is encrypted at the field level with a per-user key.** Deleting that key ("crypto-shredding") makes a user's health data unrecoverable, including from backups.
8. **Mobile first, delivered in vertical slices.** Every phase from 2 to 7 ships API + Android screens together. Phase 8 becomes "web dashboard, SEO site and parity" instead of "integrate the clients for the first time" (see [roadmap](08-roadmap.md)).
9. **Hosting in India.** MongoDB Atlas and compute in AWS `ap-south-1` (Mumbai) for latency and data-protection posture. The AI provider processes data abroad, and that is disclosed; see doc 06.

## What I need from you before Phase 1

See the **Open questions** section at the end of [01-requirements-analysis.md](01-requirements-analysis.md#open-questions).
