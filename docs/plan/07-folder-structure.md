# 07 · Monorepo Folder Structure

> **Update (2026-12-22):** the backend lives in its own repository, `github.com/nutrix0/NutriX_Backend` (its ADR 0001). The `apps/api` part below describes that repo's internal layout. API contracts reach the clients through the generated `docs/openapi.json` instead of a shared `packages/contracts`, and the fitness engine starts inside the backend. The client apps keep the layout below.

pnpm workspaces + Turborepo. Package scope `@nutrix/*`. If the existing backend repo is merged in (01 · G2), it becomes `apps/api` with its history preserved.

```
nutrix/  (this repo: NutriX)
├── apps/
│   ├── api/                          # Express API + worker (same code, two entrypoints)
│   │   ├── src/
│   │   │   ├── server.ts             # HTTP entrypoint
│   │   │   ├── worker.ts             # BullMQ consumers + cron entrypoint
│   │   │   ├── app.ts                # express app factory (used by tests)
│   │   │   ├── config/               # zod-validated env, constants
│   │   │   ├── core/                 # cross-cutting: http (errors, problem+json), auth (jwt, guards, rbac),
│   │   │   │                         # db (mongoose conn, transactions), redis, queue, logger, crypto (envelope enc),
│   │   │   │                         # storage (s3), rate-limit, idempotency, i18n, pagination
│   │   │   ├── modules/
│   │   │   │   ├── auth/             # each module: *.routes.ts, *.controller.ts, *.service.ts,
│   │   │   │   ├── users/            #   *.repository.ts, *.model.ts, *.jobs.ts, __tests__/
│   │   │   │   ├── onboarding/
│   │   │   │   ├── profile/          # profile, health-profile, targets
│   │   │   │   ├── privacy/          # consents, export, deletion
│   │   │   │   ├── exercises/
│   │   │   │   ├── workouts/         # plans, sessions, PRs, overload
│   │   │   │   ├── nutrition/        # foods, recipes, meal-plans, food-logs, swaps, barcode
│   │   │   │   ├── tracking/         # body-metrics, daily-logs, habits, health-connect, photos
│   │   │   │   ├── progress/         # summaries, charts, reports, exports (pdf/csv)
│   │   │   │   ├── ai/               # provider layer, router, prompts, validators, safety, quota, usage (see doc 05)
│   │   │   │   ├── coach/            # conversations, messages (SSE), memories, proposals
│   │   │   │   ├── analysis/         # weekly analysis jobs
│   │   │   │   ├── gamification/     # streaks, achievements
│   │   │   │   ├── billing/          # plans, subscriptions, entitlements, google-play, razorpay, webhooks
│   │   │   │   ├── ads/              # ad config, rewarded SSV
│   │   │   │   ├── notifications/    # devices, push (expo/fcm), email, campaigns, scheduling
│   │   │   │   ├── content/          # articles
│   │   │   │   ├── support/          # tickets, feedback
│   │   │   │   ├── admin/            # admin routes composing other modules' services + analytics, audit
│   │   │   │   └── system/           # system-config, feature flags, health checks
│   │   │   └── routes.ts             # mounts module routers under /v1
│   │   ├── migrations/               # migrate-mongo scripts (indexes, data, seeds for roles)
│   │   ├── seed/                     # content seeds: exercises, foods, recipes, templates (versioned CSV/JSON)
│   │   ├── test/                     # integration tests (supertest + mongodb-memory-server), ai-evals/
│   │   ├── Dockerfile
│   │   └── .env.example
│   │
│   ├── mobile/                       # Expo (React Native) Android app
│   │   ├── app/                      # Expo Router routes
│   │   │   ├── (auth)/               # welcome, login, register, forgot
│   │   │   ├── (onboarding)/         # progressive steps, health questionnaire, consent
│   │   │   ├── (tabs)/               # home, workout, diet, progress, profile
│   │   │   ├── coach/                # chat
│   │   │   ├── workout/session/      # live session, rest timer
│   │   │   └── paywall.tsx …
│   │   ├── src/
│   │   │   ├── components/           # app UI kit (built on design tokens)
│   │   │   ├── features/             # feature folders: hooks, screens parts, local state
│   │   │   ├── offline/              # sqlite store, outbox, sync engine
│   │   │   ├── services/             # auth storage, push, billing, ads, health-connect, analytics
│   │   │   ├── theme/                # token → RN theme, light/dark
│   │   │   └── lib/
│   │   ├── assets/
│   │   ├── app.config.ts             # env-driven Expo config
│   │   ├── eas.json
│   │   └── .env.example
│   │
│   ├── web/                          # Next.js public site + user dashboard
│   │   ├── src/app/
│   │   │   ├── (marketing)/          # home, pricing, features, about, legal
│   │   │   ├── exercises/[slug]/     # SEO
│   │   │   ├── nutrition/[slug]/     # SEO (Indian food pages)
│   │   │   ├── blog/[slug]/
│   │   │   ├── (dashboard)/app/…     # authenticated user area
│   │   │   └── api/                  # BFF route handlers (auth cookie, proxy)
│   │   ├── src/components/ · src/lib/
│   │   ├── Dockerfile
│   │   └── .env.example
│   │
│   └── admin/                        # Next.js admin dashboard
│       ├── src/app/(auth)/ · src/app/(console)/{users,subscriptions,ai,content,support,notifications,ads,config,analytics,audit}
│       ├── Dockerfile
│       └── .env.example
│
├── packages/
│   ├── contracts/                    # Zod schemas + inferred TS types for all API I/O and AI outputs; OpenAPI generator
│   ├── fitness-engine/               # pure TS: bmr/tdee/macros/bmi/waist, targets, safety screening, contraindications,
│   │                                 # portion fitting, nutrition totals + uncertainty, overload rules, trends (EMA/regression),
│   │                                 # plan validators. 100% unit-tested, no I/O.
│   ├── api-client/                   # typed fetch client + TanStack Query hooks (shared by mobile/web/admin)
│   ├── design-tokens/                # colors, type scale, spacing, radii, shadows, motion → Tailwind preset + RN theme
│   ├── i18n/                         # en.json, hi.json, shared formatters (numbers, units, dates in IST)
│   └── config/                       # tsconfig bases, eslint, prettier, vitest presets
│
├── infra/
│   ├── docker/                       # compose files: docker-compose.yml (dev), docker-compose.prod.yml
│   ├── caddy/                        # Caddyfile (TLS, reverse proxy)
│   ├── scripts/                      # deploy, backup verification, restore drill, key rotation
│   └── terraform/                    # (Phase 11, optional) cloud resources
│
├── docs/
│   ├── plan/                         # this planning package
│   ├── adr/                          # architecture decision records
│   ├── api/                          # generated OpenAPI + guides
│   ├── deployment.md · runbooks/     # ops, incident, backup/restore
│   └── legal/                        # privacy notice, terms (drafts for counsel)
│
├── .github/workflows/                # ci.yml (lint, typecheck, test, build), deploy.yml, eas-build.yml, security.yml
├── .env.example                      # root: compose-level variables
├── docker-compose.yml → infra/docker/docker-compose.yml
├── turbo.json · pnpm-workspace.yaml · package.json
└── README.md
```

## Dependency rules (enforced with eslint `import/no-restricted-paths`)

- `packages/*` never import from `apps/*`.
- `fitness-engine` has zero runtime dependencies besides `contracts` types: pure functions only.
- API modules talk to each other through their **service** exports, never another module's models or repositories.
- Only `modules/ai/provider/*` may import an AI SDK.
- Only `modules/billing/*` may import payment SDKs or read payment secrets.

## Environment variables (initial set, documented in `.env.example`)

`NODE_ENV, PORT, APP_URL, WEB_URL, ADMIN_URL, MONGODB_URI, REDIS_URL, JWT_PRIVATE_KEY, JWT_PUBLIC_KEYS, ENCRYPTION_MASTER_KEY (dev) / KMS_KEY_ID (prod), S3_ENDPOINT, S3_BUCKET_*, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, ANTHROPIC_API_KEY, AI_DAILY_BUDGET_USD, GOOGLE_OAUTH_CLIENT_IDS, GOOGLE_PLAY_PACKAGE_NAME, GOOGLE_PLAY_SERVICE_ACCOUNT_JSON, GOOGLE_PUBSUB_AUDIENCE, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, ADMOB_SSV_KEYS_URL, EXPO_ACCESS_TOKEN, EMAIL_PROVIDER_API_KEY, SENTRY_DSN, LOG_LEVEL`. Mobile/web only receive `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` public values (API URL, Razorpay key ID, AdMob app ID, Sentry DSN).
