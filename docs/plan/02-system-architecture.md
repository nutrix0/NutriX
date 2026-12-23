# 02 · System Architecture

## 1. High-level view

```mermaid
flowchart LR
  subgraph Clients
    M[Android app<br/>Expo / React Native]
    W[Website + user dashboard<br/>Next.js]
    A[Admin dashboard<br/>Next.js]
  end

  subgraph Edge
    CDN[CDN / WAF<br/>Cloudflare]
  end

  subgraph Platform["NutriX platform (AWS ap-south-1)"]
    API[API service<br/>Express + TS<br/>stateless, N replicas]
    WK[Worker service<br/>BullMQ consumers + cron]
    R[(Redis<br/>queues, rate limits, cache)]
    DB[(MongoDB Atlas<br/>replica set)]
    S3[(Object storage<br/>S3 / R2)]
    KMS[KMS / secrets manager]
  end

  subgraph External
    AI[Claude API<br/>via AI provider layer]
    GP[Google Play<br/>Billing + RTDN via Pub/Sub]
    RZ[Razorpay<br/>Subscriptions + webhooks]
    FCM[Expo Push / FCM]
    MAIL[Email: SES / Resend]
    SEN[Sentry]
    ADS[AdMob / AdSense]
    HC[Health Connect<br/>on-device]
  end

  M -- HTTPS JSON / SSE --> CDN
  W -- via Next BFF --> CDN
  A -- via Next BFF --> CDN
  CDN --> API
  API <--> DB
  API <--> R
  API --> S3
  API --> KMS
  R <--> WK
  WK <--> DB
  WK --> AI
  API --> AI
  GP -- RTDN push --> API
  RZ -- webhooks --> API
  WK --> FCM
  WK --> MAIL
  M -.-> ADS
  W -.-> ADS
  M -.-> HC
  API & WK & M & W & A -.-> SEN
```

## 2. Components

### 2.1 Android app (`apps/mobile`)

- **Expo SDK (latest stable) + React Native + TypeScript**, with **EAS Build** and development builds, not Expo Go. Native modules (Health Connect, Play Billing, AdMob) require dev builds.
- **Navigation**: Expo Router, with a bottom tab bar of Home · Workout · Diet · Progress · Profile. The AI coach is a floating entry point on Home plus a header action. Onboarding is its own stack.
- **State/data**: TanStack Query for server state, with a persisted cache (MMKV) and an **offline mutation queue**. Zustand for small UI state.
- **Local DB**: `expo-sqlite` for the offline workout session store and pending mutation outbox.
- **Styling**: a token-driven theme from `packages/design-tokens`. Light/dark follow the system with an override. Reanimated for animations, Victory Native / react-native-skia for charts.
- **Secure storage**: `expo-secure-store` (Android Keystore) for refresh tokens. Never AsyncStorage.
- **i18n**: `i18next` with shared `packages/i18n` resources (en, hi).
- **Integrations**: `expo-notifications` (FCM), Google Play Billing (`react-native-iap` or `expo-iap`, chosen in Phase 9 after checking current Expo support), `react-native-google-mobile-ads` + UMP consent, Health Connect (`react-native-health-connect`), Google Sign-In.
- **Release**: EAS Submit to the Play internal → closed → production tracks. OTA JS updates via EAS Update for non-native fixes, gated by runtime version.

### 2.2 Website (`apps/web`)

- **Next.js (App Router) + TypeScript + Tailwind** (tokens from `packages/design-tokens`).
- **Public (SEO)**: SSG/ISR pages for the home page, pricing, features, blog/articles (from the admin CMS), the **exercise library** (one page per exercise) and the **Indian food nutrition database** (one page per food, e.g. "Calories in 1 medium roti"). These are long-tail SEO assets. Also structured data (JSON-LD), sitemap, hreflang (en/hi), OG images, Core Web Vitals budget.
- **User dashboard**: authenticated area showing today's plan, logs, progress charts, plan PDFs, subscription management (Razorpay checkout), and privacy center (export/delete/consents).
- **BFF pattern**: browser → Next.js route handlers → API. The refresh token lives in an `httpOnly; Secure; SameSite=Lax` first-party cookie on the web domain, and the access token stays server-side or in memory. This avoids exposing tokens to JS and avoids third-party cookie problems.

### 2.3 Admin dashboard (`apps/admin`)

- A separate Next.js app on `admin.<domain>`, with a stricter CSP, **mandatory TOTP 2FA**, shorter sessions, optional IP allowlist and full audit logging.
- Data tables, CMS editors (exercise, food, recipe, template, article), analytics charts, and support tooling with PII masking.

### 2.4 API service (`apps/api`, entrypoint `server.ts`)

- **Node.js LTS + Express 5 + TypeScript**, as a modular monolith with one folder per domain module.
- Each module has `routes → controller → service → repository (Mongoose models)`, with Zod validation at the edge (from `packages/contracts`).
- **Cross-cutting middleware**: request ID, pino-http logging (with PII redaction), helmet, CORS allowlist, body size limits, rate limiting (Redis), auth (JWT verify), RBAC/permission guard, entitlement guard, idempotency-key handling, and error → RFC 9457 problem+json.
- **Streaming**: SSE for AI chat responses.
- **Stateless**: scales horizontally behind a load balancer. All session state lives in MongoDB/Redis.

### 2.5 Worker service (`apps/api`, entrypoint `worker.ts`)

The same codebase and modules as the API, with a different process role. **BullMQ** queues on Redis:

| Queue           | Jobs                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `ai.plans`      | Workout plan generation, meal plan generation (weekly)                                                   |
| `ai.analysis`   | Weekly progress analysis (submitted through the AI provider's **batch API** where possible, at 50% cost) |
| `ai.vision`     | Food photo analysis (v1.1)                                                                               |
| `billing`       | Process RTDN/Razorpay events, reconcile subscriptions nightly, grace-period expiry                       |
| `notifications` | Push/email fan-out, scheduled reminders (per user timezone)                                              |
| `privacy`       | Data export bundle (ZIP to S3, signed URL), account deletion, crypto-shred                               |
| `analytics`     | Nightly roll-ups into `analytics_daily` (DAU/MAU, MRR, churn, AI spend)                                  |
| `maintenance`   | Streak evaluation, badge awarding, cleanup of expired uploads                                            |

Cron runs through BullMQ repeatable jobs, so only one worker runs each job.

### 2.6 Data stores

- **MongoDB Atlas** (replica set, required for transactions). M10 at launch, scaling vertically to M30, then sharding by `userId` on high-volume log collections only if ever needed.
- **Redis**: queues, rate-limit counters, short-lived caches (food search, exercise lists, entitlement cache), idempotency keys. Managed (ElastiCache / Upstash) or a container with AOF persistence for the queue.
- **Object storage**: S3 (or Cloudflare R2, which has no egress fees) for exercise media, food photos, progress photos (private bucket, server-side encryption, signed URLs only), export bundles and generated PDFs.

### 2.7 Shared packages

`contracts` (Zod schemas/types), `fitness-engine` (pure deterministic calculations and safety rules), `api-client` (typed client + TanStack Query hooks), `design-tokens`, `i18n`, `config` (tsconfig/eslint/prettier). See [07-folder-structure.md](07-folder-structure.md).

## 3. Key flows

### 3.1 Authentication

```mermaid
sequenceDiagram
  participant C as Client
  participant API
  participant DB as MongoDB
  C->>API: POST /auth/login {email, password}
  API->>DB: find user, argon2id verify
  API->>DB: create session {familyId, refreshHash, device}
  API-->>C: accessToken (JWT, 15 min) + refreshToken (opaque, 30 d)
  Note over C: Mobile keeps refresh in SecureStore.<br/>Web: BFF sets httpOnly cookie.
  C->>API: GET /me (Authorization: Bearer access)
  C->>API: POST /auth/refresh {refreshToken}
  API->>DB: hash lookup → rotate (new refresh, old marked used)
  alt reused (already-rotated) token presented
    API->>DB: revoke whole family (likely theft)
    API-->>C: 401, re-login
  end
```

- **Passwords**: argon2id (memory-hard parameters tuned to ~250 ms on prod hardware), breached-password check via k-anonymity (HIBP range API, optional), minimum 8 chars, no composition rules (NIST 800-63B).
- **Access token**: JWT signed with **EdDSA (Ed25519)**, with a `kid` header for key rotation. Claims: `sub`, `role`, `tier`, `sid`, `exp` (15 min). Minimal claims, no PII.
- **Refresh token**: 256-bit random, stored as SHA-256 hash, rotated on every use, with reuse detection per token family. 30-day sliding expiry, 90-day absolute.
- **Google Sign-In**: the client gets an ID token, and the API verifies it against Google's JWKS and audience before linking or creating the account.
- **Email verification / password reset**: 6-digit OTP or signed single-use link, hashed in DB, TTL 15 min, attempt-limited.
- **Age gate**: date of birth is required at signup and under-18 sign-ups are blocked (stored as `ageVerified: self-declared`).
- **Admin**: separate login, TOTP 2FA required, 8-hour absolute session, re-auth for destructive actions.
- **Logout everywhere** revokes all session families.

### 3.2 Authorization

- **Roles**: `user`, `support`, `content_manager`, `analyst`, `admin`, `super_admin`.
- **Permissions** are fine-grained strings (`users:read`, `users:pii:read`, `subscriptions:refund`, `foods:write`, `ai:costs:read`, `config:write`…). A role maps to a permission set (stored in DB, editable only by super_admin). The guard checks permissions, not role names.
- **Resource ownership**: every user-scoped query is filtered by `userId` from the token in the repository layer, so it can't be forgotten in a controller. Tests cover IDOR attempts.
- **Entitlements**: `requireEntitlement('ai.coach.advanced')` middleware reads the cached entitlement (Redis, 5 min TTL) that the subscription service computes.

### 3.3 Onboarding → first plan

1. Progressive onboarding (5–7 short steps, resumable): basics → goal → body → schedule & location → food preferences → lifestyle. Each step saves to `profiles` (`PATCH /onboarding/steps/:step`).
2. **Private health questionnaire**, a separate screen with its own consent. Answers are encrypted, and the safety engine computes `riskLevel` and `constraints`.
3. The deterministic engine computes targets (calories, macros, water, training volume band) → `targets`.
4. The API enqueues `ai.plans` jobs (workout + 7-day meal plan). Meanwhile the client shows the deterministic "starter" plan right away (template-based, real data, not a placeholder) and then swaps in the personalised plan when the job finishes (push + polling).
5. If `riskLevel = high`, AI plan generation is restricted to low-intensity general plans and the user sees a clear "consult a doctor" screen (see doc 06).

### 3.4 Offline-first workout logging

- Starting a session on mobile writes a local session record (SQLite) with client-generated ULIDs for the session and sets.
- Each completed set is appended locally right away, so the rest timer and UI never wait on the network.
- An outbox syncs to `POST /workout-sessions/sync` with an `Idempotency-Key`. The server upserts by client ULID, so retries are safe.
- Conflicts: last-writer-wins per set (sets are user-owned and rarely edited on two devices). The server recomputes PRs and volume after sync.

### 3.5 Subscription purchase (Android)

1. The app fetches offerings from `GET /billing/offerings` (server-controlled, so pricing can change without an app update).
2. Play Billing purchase → the app sends `purchaseToken` to `POST /billing/google/verify`.
3. The API calls the **Google Play Developer API** (`purchases.subscriptionsv2.get`) with a service account, validates package/product, **acknowledges** the purchase, and upserts `subscriptions`. It then recomputes the entitlement.
4. Ongoing state changes (renewal, grace period, account hold, cancel, revoke, expire) arrive as **RTDN** via Cloud Pub/Sub push to `POST /webhooks/google-play`. Each is verified (Pub/Sub OIDC JWT), stored in `billing_events` (idempotent on messageId), and the state is re-fetched from the API (notifications are treated as hints, never as truth).
5. **Restore purchases**: the app queries Play for owned purchases and re-sends tokens. The server links them to the current account, or flags them if they're already linked elsewhere.

### 3.6 Subscription purchase (web)

1. `POST /billing/razorpay/subscriptions` creates a Razorpay Subscription (plan ID mapped server-side) and returns `subscription_id` + the public key ID.
2. The browser opens Razorpay Checkout (card / UPI Autopay / netbanking e-mandate).
3. The checkout callback goes to `POST /billing/razorpay/verify`, which checks the signature with HMAC-SHA256 using the secret (server only).
4. Webhooks (`subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `payment.failed`, `refund.processed`) go to `POST /webhooks/razorpay`, which verifies `X-Razorpay-Signature` and processes idempotently on event ID.
5. Cross-platform: a premium bought on the web unlocks Android too (and vice versa), because entitlements belong to the account. Android must still not _link to_ web checkout from inside the app unless Play policy allows it (see doc 06).

### 3.7 AI coach chat

Client → `POST /coach/conversations/:id/messages` (SSE). API steps: quota check → safety pre-screen (rules + small-model classifier) → context assembly (cached system prompt, profile summary, consented memories, computed recent stats) → provider stream with tools (read-only data tools, `propose_plan_change`) → stream tokens to client → persist message + usage ledger. See doc 05.

## 4. Cross-cutting concerns

| Concern          | Approach                                                                                                                                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration    | `zod`-validated env at boot (app fails fast on missing/invalid values); `.env.example` per app; secrets from AWS Secrets Manager / SSM in prod; feature flags + remote config in `system_config` (cached)               |
| Logging          | `pino` JSON logs, request ID propagation (`x-request-id`), user ID hashed in logs, redaction list (passwords, tokens, health fields, emails), shipped to Grafana Cloud Loki / Better Stack                              |
| Errors           | Sentry (API, worker, web, admin, mobile) with release tracking, source maps, PII scrubbing; problem+json errors with stable `code`s for clients                                                                         |
| Metrics & uptime | Health endpoints (`/healthz` liveness, `/readyz` checks DB/Redis); uptime monitor; OpenTelemetry traces (optional, Phase 11)                                                                                            |
| Rate limiting    | Redis sliding window: global per IP, per user, stricter on auth (login 5/min/IP+account) and AI endpoints; `Retry-After` headers                                                                                        |
| Caching          | HTTP caching + CDN for public SEO pages and media; Redis for food search and exercise library; ETags on plan endpoints                                                                                                  |
| i18n             | UI strings in `packages/i18n`; DB content has `{ en, hi }` localized fields; API takes `Accept-Language`                                                                                                                |
| Time             | All timestamps UTC; "day" buckets computed in the user's timezone (stored `localDate: 'YYYY-MM-DD'` on daily logs)                                                                                                      |
| Files            | Upload via pre-signed S3 POST with content-type + size limits; server verifies magic bytes, strips EXIF (location), re-encodes images (sharp); private buckets; malware scan for non-image types (none accepted at MVP) |
| Security headers | helmet (API), strict CSP + HSTS on web/admin, no inline scripts in admin                                                                                                                                                |

## 5. Deployment topology

### 5.1 Environments

`local` (Docker Compose) → `staging` (prod-like, separate Atlas project, Play internal test track, Razorpay test mode) → `production`.

### 5.2 Production, launch configuration (cost-conscious)

- **Compute**: 2 × small VMs (AWS EC2 `t4g.medium` or Lightsail equivalent) in `ap-south-1`, running Docker Compose: `api` (2 replicas per VM), `worker` (1), `web`, `admin`, and **Caddy** (TLS, reverse proxy). Cloudflare in front for DNS/CDN/WAF/DDoS protection.
- **Database**: MongoDB Atlas M10, `ap-south-1`, continuous backup + PITR.
- **Redis**: AWS ElastiCache (t4g.micro) or Upstash (pay-per-request).
- **Storage**: Cloudflare R2 or S3 + CloudFront.
- **CI/CD**: GitHub Actions → build images → push to GHCR/ECR → deploy over SSH, or by a pull-based agent, with health-checked rolling restart. Migrations run as a one-off job before rollout.

### 5.3 Growth path (no code changes needed)

Move containers to **ECS Fargate** (or a managed Kubernetes) once more than 2 VMs are needed. Separate worker autoscaling by queue depth. Atlas scales vertically. Add a read replica for analytics queries. Shard only very high-volume log collections by `userId` if ever required.

### 5.4 Local development (`docker-compose.yml`)

`mongo` (single-node replica set), `redis`, `minio` (S3-compatible), `mailpit` (email capture), `api`, `worker`, `web`, `admin`. The mobile app runs on a device/emulator against the local API (`EXPO_PUBLIC_API_URL`). AI calls in dev go to the real API with a low-cost model, or to a **recorded-fixture provider** used **only in tests**, never shipped as a production response path.

## 6. Technology choices: rationale and alternatives considered

| Choice                         | Why                                                                                          | Alternative considered                                |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| pnpm + Turborepo monorepo      | Shared types/contracts and atomic changes across API + clients; Expo supports pnpm monorepos | Nx (heavier), polyrepo (contract drift)               |
| Express 5                      | Requested; mature; async error handling in v5                                                | Fastify (faster, but not requested)                   |
| Mongoose                       | Requested; schema validation, middleware                                                     | Native driver + Zod only                              |
| Zod contracts → OpenAPI        | One source of truth; runtime validation on both ends                                         | Hand-written OpenAPI                                  |
| BullMQ + Redis                 | Reliable jobs, retries, cron, rate-limited AI workers                                        | Agenda (Mongo-based, weaker at scale)                 |
| Separate admin app             | Security isolation, separate CSP/2FA/IP rules                                                | Admin as a route group in web                         |
| Health Connect for steps/sleep | Android standard, battery-friendly, future wearable bridge                                   | Raw pedometer sensor                                  |
| Atlas over self-hosted Mongo   | Backups/PITR, upgrades, monitoring, failover handled for us                                  | Self-hosted replica set (cheaper, much more ops risk) |
