# 08 · Development Roadmap

**Assumptions**: 2 full-stack engineers working with AI assistance, plus part-time design, RD and trainer reviewers. The estimates are calendar weeks with honest buffers. With 1 engineer, multiply by ~1.7.

## One change to the phase order

The brief puts "Website and Android integration" at Phase 8. If the API were built for seven phases before any real client used it, problems with API shape, offline behaviour and UX would surface very late. So:

- **Phases 2–7 are vertical slices**: each ships the API **and** the Android screens for that domain, tested together.
- **Phase 8** becomes **Website (SEO + user dashboard), web/Android parity, and design polish**.

Every phase still ends with tests, docs and a demo, as you asked.

## Definition of done (every phase)

- Unit tests for services/engine (≥ 80% line coverage on `fitness-engine`, `billing`, `ai/validators`, `auth`), API integration tests for every new endpoint (happy path, validation, authz/IDOR, rate limits), and component tests for key screens.
- No placeholder handlers, no hardcoded demo responses, no dead buttons. A feature that isn't ready is hidden behind a feature flag.
- Loading, empty, error and offline states designed and implemented.
- OpenAPI regenerated; README / module docs / `.env.example` updated; ADRs for notable decisions.
- Deployed to staging and demoed; security checklist for the phase reviewed.

---

## Phase 1 · Project setup & architecture (1.5 weeks)

**Deliverables**

- Audit and merge the existing backend repo (strategy per 01 · G2).
- pnpm/Turborepo monorepo, shared `config`, `contracts`, `fitness-engine` (skeleton), `design-tokens`, `i18n`.
- `apps/api`: Express 5 app factory, zod env config, pino logging with redaction, error handling (problem+json), request IDs, helmet/CORS, rate limiting, health checks, Mongo (Atlas dev cluster) + Redis connections, BullMQ worker entrypoint, migrate-mongo setup, OpenAPI generation.
- `apps/mobile` (Expo dev build), `apps/web`, `apps/admin` shells with theming (light/dark) and i18n wired.
- Docker Compose dev stack; GitHub Actions CI (lint, typecheck, test, build, gitleaks, audit); Sentry projects; staging environment.
- Design system v1: tokens, typography, core components (buttons, inputs, cards, sheets, charts style), app icon/brand basics.

**Exit**: `pnpm dev` brings up everything; CI is green; staging deploy works; a health check is visible from the mobile app on a device.

## Phase 2 · Authentication & onboarding (2.5 weeks)

**Deliverables**

- Register/login/refresh/logout, Google Sign-In, email verification, password reset, session management, age gate, RBAC + permission guard, admin login with TOTP.
- Consent ledger + legal document versioning; draft Privacy Notice / Terms / Disclaimer (en/hi) for counsel.
- Progressive onboarding (server-driven steps, resumable) on mobile; health questionnaire with separate consent; envelope encryption (`user_keys`) for health data.
- Mobile auth flows with SecureStore; web BFF auth with httpOnly cookies.

**Exit**: auth test suite (token rotation, reuse detection, lockout, IDOR, enumeration resistance) passes; a user can sign up and finish onboarding on Android; health data is verified encrypted at rest.

## Phase 3 · Profile & fitness calculations (1.5 weeks)

**Deliverables**

- `fitness-engine`: BMR (Mifflin-St Jeor), TDEE, goal-based targets with every safety bound, macros, water, BMI/waist with Indian cut-offs, weight-trend maths (EMA, regression), uncertainty propagation.
- Safety screening → `riskLevel` / `constraintTags`; contraindication map (reviewed by trainer/physio).
- Targets API + history + what-if preview; profile edit flows on mobile; profile/settings screens.

**Exit**: engine property-based tests (no input produces a target below the floor or an unsafe rate); clinician/RD sign-off on the rule table.

## Phase 4 · Workout management (3 weeks)

**Deliverables**

- Exercise library schema, admin import, ~250 seeded exercises with licensed media (content workstream).
- Workout templates; the deterministic plan builder (template-based, used for the starter plan and as fallback); custom plan editor with the same validators.
- Today's workout, calendar, **offline live session** (sets, weights, rest timer, notes), sync with idempotency, history, PRs, e1RM, muscle-volume tracking, deterministic progressive-overload suggestions, exercise swaps.

**Exit**: a full workout logged in airplane mode syncs correctly after reconnect; PR detection tested; template plans validated for every goal × experience × location combination.

## Phase 5 · Nutrition & diet planning (4 weeks)

**Deliverables**

- Food + recipe schemas; recipe nutrition computed from ingredients; data import pipeline with quality grades; **~1,000 foods / ~300 recipes** curated with RD review (content workstream, starts in Phase 1).
- Bilingual search (Hinglish aliases), food logging (search, from plan, quick add), daily totals with uncertainty display ("≈ 420 kcal ± 15%").
- Diet templates + deterministic weekly plan generator (fallback / free tier); deterministic meal swaps (macro-similar); portion fitting; shopping list; plan PDF.
- Diet tab on mobile: today's meals, swap sheet, log flow, water tracker.

**Exit**: every diet type × allergy combination is covered by validators; RD review of 20 sample generated weeks; swap accuracy within ±10% kcal / protein.

## Phase 6 · AI fitness coach integration (3 weeks)

**Deliverables**

- AI provider layer, Claude adapter, model router, usage ledger + price table, quotas/credits, daily budget circuit breaker.
- AI workout and meal plan generation pipelines (candidates → model → portioning → validators → repair → fallback) as background jobs with progress UI.
- Coach chat (SSE streaming, EN/HI), safety pre-screen + escalation, read-only tools, `propose_plan_change` + proposals UI, consented memories with management screen.
- Eval suite (personas + safety red-team) with recorded fixtures for CI.

**Exit**: safety red-team 100% correct escalation; validator pass ≥ 95% before fallback; p95 chat first token < 2.5 s; cost per call within the budget in doc 09.

## Phase 7 · Progress tracking & analytics (2.5 weeks)

**Deliverables**

- Body metrics and measurements, sleep (manual), steps via Health Connect, daily logs, progress photos (private).
- Charts (weight trend with EMA band, intake vs target, volume per muscle, strength progression, consistency heatmap), weekly/monthly reports, PDF/CSV export.
- Weekly analysis job: deterministic for all users, AI narrative + proposals for premium (Batch API).
- Streaks, badges, push notifications (reminders, weekly report), in-app inbox, notification preferences.
- Home dashboard final version (`/dashboard/today`).

**Exit**: report numbers match hand-calculated fixtures; trend language avoids single-point claims; notifications respect quiet hours and timezone.

## Phase 8 · Website, web/Android parity & polish (3 weeks)

**Deliverables**

- Public site: home, features, pricing, blog, **SEO exercise pages and Indian food nutrition pages** (SSG/ISR, JSON-LD, sitemap, hreflang), Core Web Vitals passing.
- User dashboard: today, plans, logs, progress charts, exports, privacy center, account settings.
- Design polish pass on Android (animations, micro-interactions, accessibility audit, dark mode QA, low-end device performance).

**Exit**: Lighthouse ≥ 90 (performance/SEO/accessibility) on key pages; WCAG 2.2 AA checks; parity checklist complete.

## Phase 9 · Subscriptions & advertisements (3 weeks)

**Deliverables**

- Plans + offerings API; Google Play Billing (purchase, acknowledge, RTDN via Pub/Sub, grace/hold/pause/cancel/expire/revoke, restore); Razorpay subscriptions on web (UPI Autopay/cards, webhooks, cancel, refunds via admin); unified entitlement service with grace periods; payment history + invoices; paywall UX (non-intrusive, not during workouts).
- AdMob (banner/native on allowed screens only, frequency caps), UMP consent, rewarded ads with server-side verification → credits; AdSense on web content pages (after approval); ads fully removed for premium.

**Exit**: subscription state machine tests for every Play/Razorpay event, including out-of-order and duplicate delivery; end-to-end on the Play internal track with license testers; Razorpay test-mode suite; premium users verified ad-free.

## Phase 10 · Admin dashboard (3 weeks)

**Deliverables**

- Users (masked PII, suspend, grants, force logout), staff & roles, subscriptions/payments/refunds, plans, AI usage/costs/routing/quotas/prices, content CMS (exercises, foods, recipes, templates, articles, achievements) with a review/publish workflow, feedback, support tickets, notification campaigns, ad config, system config/feature flags, audit log viewer.
- Analytics: DAU/WAU/MAU, registrations, onboarding funnel, conversions, MRR, churn, AI usage and spend (nightly roll-ups).

**Exit**: permission matrix tests (each role sees and does only what it should); every write audit-logged; analytics reconcile with raw data on a fixture set.

## Phase 11 · Testing, security & production deployment (3 weeks)

**Deliverables**

- E2E: Playwright (web/admin), Maestro (Android critical flows: signup → onboarding → plan → workout → log → subscribe).
- Load test (k6) at 3× expected launch peak; chaos checks (Redis down, AI provider down, Atlas failover).
- Security: ZAP scan, dependency/image scanning, an authz review, a third-party pentest (recommended), secrets rotation, incident runbook, CERT-In/DPDP breach procedures.
- Production: infra provisioning, Atlas production cluster tier upgrade + backups + restore drill, Cloudflare, monitoring/alerts, status page.
- Store launch: Play listing (en/hi), Data Safety, Health apps declaration, content rating, closed testing (Play requires a closed test with testers for new personal developer accounts), staged rollout.
- Final legal review of the privacy notice, terms and disclaimers.

**Exit**: launch checklist signed off; restore drill succeeds; staged rollout at 10% with crash-free sessions ≥ 99.5%.

---

## Timeline summary

| Phase                    | Weeks | Cumulative               |
| ------------------------ | ----- | ------------------------ |
| 1 Setup                  | 1.5   | 1.5                      |
| 2 Auth & onboarding      | 2.5   | 4                        |
| 3 Profile & calculations | 1.5   | 5.5                      |
| 4 Workouts               | 3     | 8.5                      |
| 5 Nutrition              | 4     | 12.5                     |
| 6 AI coach               | 3     | 15.5                     |
| 7 Progress               | 2.5   | 18                       |
| 8 Web & polish           | 3     | 21                       |
| 9 Subscriptions & ads    | 3     | 24                       |
| 10 Admin                 | 3     | 27                       |
| 11 Hardening & launch    | 3     | **30 weeks (~7 months)** |

**Options to launch sooner**: a closed beta can start after Phase 7 (~4.5 months) with free tier only and basic admin via scripts. Phases 9 and 10 can partly overlap with 8 if a third engineer is available.

## Parallel non-engineering workstreams (start in Phase 1)

| Workstream                                             | Owner                   | Needed by                                 |
| ------------------------------------------------------ | ----------------------- | ----------------------------------------- |
| Brand name + trademark + domains                       | Founder                 | Phase 1                                   |
| Legal entity, GST, Play merchant, Razorpay KYC         | Founder + CA            | Phase 9 (start early; KYC can take weeks) |
| Food database curation (sources, licensing, RD review) | RD + data entry         | Phase 5                                   |
| Exercise media licensing/production                    | Founder + trainer       | Phase 4                                   |
| Visual design (screens in Figma)                       | Designer                | One phase ahead of engineering            |
| Legal docs review                                      | Counsel                 | Phase 11                                  |
| Hindi translation + review                             | Native-speaker reviewer | Phases 2–8 rolling                        |
| Beta tester recruitment (closed testing)               | Founder                 | Phase 7–11                                |
