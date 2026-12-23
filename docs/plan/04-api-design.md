# 04 · API Design

## 1. Conventions

- **Base URL**: `https://api.<domain>/v1`. A breaking change means a new major version prefix. Additive changes ship without a version bump.
- **Format**: JSON (UTF-8). Request and response bodies are defined as Zod schemas in `packages/contracts`. The OpenAPI 3.1 spec is generated from them (`/v1/openapi.json`, with Swagger UI in non-prod).
- **Auth**: `Authorization: Bearer <access JWT>`. Webhooks use provider signatures instead. Admin endpoints live under `/v1/admin/*` and require an admin-audience token + 2FA session.
- **Errors**: RFC 9457 `application/problem+json`:
  ```json
  {
    "type": "https://docs.nutrix.app/errors/quota-exceeded",
    "title": "AI quota exceeded",
    "status": 429,
    "code": "AI_QUOTA_EXCEEDED",
    "detail": "...",
    "requestId": "01J...",
    "errors": [{ "path": "body.weightKg", "message": "..." }]
  }
  ```
  Clients switch on the stable `code`, never on the message text.
- **Pagination**: cursor-based, `?limit=20&cursor=<opaque>` → `{ items, nextCursor }`.
- **Filtering by date**: `?from=YYYY-MM-DD&to=YYYY-MM-DD`, interpreted in the user's local dates.
- **Idempotency**: `Idempotency-Key` header is **required** on payment, sync and AI-job-creating POSTs, and optional elsewhere. Responses are cached in Redis for 24 h per `(userId, key)`.
- **Concurrency**: plans return an `ETag`. Edits send `If-Match` and get `412` on conflict.
- **Localization**: `Accept-Language: en|hi` selects `LocalizedText` resolution. Admin endpoints return both languages.
- **Rate-limit headers**: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, `Retry-After`.
- **AI streaming**: `text/event-stream` with events `token`, `tool`, `proposal`, `notice`, `done`, `error`.
- **Common guards** (noted in the tables): 🔓 public · 👤 authenticated user · ⭐ premium entitlement · 🛡 admin permission (`perm`) · 🔏 provider signature · 🎫 idempotency key required.

## 2. Endpoints

### 2.1 Auth `/auth`

| Method | Path                                   | Guard | Purpose                                                             |
| ------ | -------------------------------------- | ----- | ------------------------------------------------------------------- |
| POST   | `/auth/register`                       | 🔓    | Email, password, DOB (18+ check), locale, consents (terms, privacy) |
| POST   | `/auth/login`                          | 🔓    | Email + password → tokens                                           |
| POST   | `/auth/google`                         | 🔓    | Google ID token → tokens (link or create)                           |
| POST   | `/auth/refresh`                        | 🔓    | Rotate refresh token                                                |
| POST   | `/auth/logout`                         | 👤    | Revoke current session                                              |
| POST   | `/auth/logout-all`                     | 👤    | Revoke all sessions                                                 |
| POST   | `/auth/email/verify/request`           | 👤    | Send verification OTP                                               |
| POST   | `/auth/email/verify/confirm`           | 👤    | Confirm OTP                                                         |
| POST   | `/auth/password/forgot`                | 🔓    | Send reset OTP/link (always 202, no account enumeration)            |
| POST   | `/auth/password/reset`                 | 🔓    | Reset with token                                                    |
| POST   | `/auth/password/change`                | 👤    | Change password (requires current password)                         |
| GET    | `/auth/sessions`                       | 👤    | List active sessions/devices                                        |
| DELETE | `/auth/sessions/:id`                   | 👤    | Revoke a session                                                    |
| POST   | `/auth/phone/otp/request` · `/confirm` | 🔓    | _(v1.1)_ Phone OTP                                                  |

### 2.2 Me, onboarding & profile

| Method | Path                                    | Guard | Purpose                                                                              |
| ------ | --------------------------------------- | ----- | ------------------------------------------------------------------------------------ |
| GET    | `/me`                                   | 👤    | User, entitlement, locale, onboarding state, feature flags                           |
| PATCH  | `/me`                                   | 👤    | Locale, timezone, units, display name                                                |
| GET    | `/onboarding`                           | 👤    | Steps definition (server-driven) + saved answers                                     |
| PATCH  | `/onboarding/steps/:step`               | 👤    | Save one step (validated per step)                                                   |
| POST   | `/onboarding/complete`                  | 👤 🎫 | Finalize → compute targets → enqueue first plans; returns starter plan IDs + job IDs |
| GET    | `/profile` · PATCH `/profile`           | 👤    | Fitness profile; edits that change targets return a recalculation preview            |
| GET    | `/health-profile`                       | 👤    | Decrypted answers (owner only) + riskLevel                                           |
| PUT    | `/health-profile`                       | 👤    | Submit/replace questionnaire (requires `health_data_processing` consent) → re-screen |
| POST   | `/health-profile/clearance`             | 👤    | Attest doctor clearance (unlocks restricted plan types per rules)                    |
| GET    | `/targets/current` · `/targets/history` | 👤    | Current and historical targets                                                       |
| POST   | `/targets/preview`                      | 👤    | What-if calculation (deterministic, no AI)                                           |

### 2.3 Consent & privacy `/privacy`

| Method | Path                             | Guard | Purpose                                                                                                  |
| ------ | -------------------------------- | ----- | -------------------------------------------------------------------------------------------------------- |
| GET    | `/privacy/consents`              | 👤    | Current consent state per purpose + notice versions                                                      |
| PUT    | `/privacy/consents/:purpose`     | 👤    | Grant/withdraw (append to ledger). Withdrawing `ai_memory` deletes memories                              |
| POST   | `/privacy/export`                | 👤 🎫 | Request data export → job → emailed/signed link                                                          |
| GET    | `/privacy/requests`              | 👤    | Status of export/delete requests                                                                         |
| POST   | `/privacy/delete-account`        | 👤 🎫 | Schedule deletion (re-auth required; 30-day grace; cancels Razorpay subs; tells user to cancel Play sub) |
| POST   | `/privacy/delete-account/cancel` | 👤    | Undo during grace                                                                                        |
| GET    | `/legal/:doc`                    | 🔓    | Current privacy notice / terms (versioned, en/hi)                                                        |

### 2.4 Exercises & workouts

| Method | Path                                            | Guard | Purpose                                                                                                                           |
| ------ | ----------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/exercises`                                    | 👤    | Search/filter (muscle, equipment, location, difficulty); results are filtered by the user's constraints, with `safeForUser` flags |
| GET    | `/exercises/:idOrSlug`                          | 👤    | Detail + media + alternatives                                                                                                     |
| GET    | `/public/exercises` · `/public/exercises/:slug` | 🔓    | SEO pages (cached)                                                                                                                |
| GET    | `/workout-plans/active`                         | 👤    | Active plan with schedule                                                                                                         |
| GET    | `/workout-plans` · `/workout-plans/:id`         | 👤    | History, detail                                                                                                                   |
| POST   | `/workout-plans/generate`                       | 👤 🎫 | Enqueue AI plan generation (quota-checked) → `{ jobId }`                                                                          |
| POST   | `/workout-plans`                                | 👤    | Create custom plan (validated by the same rules)                                                                                  |
| PATCH  | `/workout-plans/:id`                            | 👤    | Edit days/items (If-Match); validator warnings returned                                                                           |
| POST   | `/workout-plans/:id/activate`                   | 👤    | Make active                                                                                                                       |
| POST   | `/workout-plans/:id/items/:itemId/swap`         | 👤    | Swap exercise (deterministic alternatives filtered by constraints)                                                                |
| GET    | `/workouts/today`                               | 👤    | Today's scheduled workout, last performance per exercise, and overload suggestions                                                |
| GET    | `/workouts/calendar?from&to`                    | 👤    | Scheduled vs completed                                                                                                            |
| POST   | `/workout-sessions/sync`                        | 👤 🎫 | Batch upsert of offline sessions/sets (by clientId) → server totals, new PRs, badges                                              |
| GET    | `/workout-sessions` · `/:id`                    | 👤    | History                                                                                                                           |
| DELETE | `/workout-sessions/:id`                         | 👤    | Delete a session                                                                                                                  |
| GET    | `/exercises/:id/history`                        | 👤    | Sets over time, e1RM trend                                                                                                        |
| GET    | `/personal-records`                             | 👤    | PR list                                                                                                                           |
| GET    | `/workouts/overload-suggestions`                | 👤    | Deterministic next-session targets                                                                                                |

### 2.5 Nutrition

| Method | Path                                             | Guard    | Purpose                                                                              |
| ------ | ------------------------------------------------ | -------- | ------------------------------------------------------------------------------------ |
| GET    | `/foods?q=&diet=&category=`                      | 👤       | Search foods + recipes (bilingual, Hinglish aliases), filtered by diet and allergies |
| GET    | `/foods/:id` · `/recipes/:id`                    | 👤       | Detail, servings, nutrition with uncertainty                                         |
| GET    | `/foods/barcode/:code`                           | 👤       | _(v1.1)_ Local DB → Open Food Facts fallback → "not found, add manually"             |
| GET    | `/public/foods/:slug` · `/public/recipes/:slug`  | 🔓       | SEO nutrition pages                                                                  |
| GET    | `/meal-plans/active`                             | 👤       | Current week                                                                         |
| GET    | `/meal-plans/:id` · `/meal-plans/:id/days/:date` | 👤       | Plan, one day                                                                        |
| POST   | `/meal-plans/generate`                           | 👤 🎫    | Enqueue AI weekly plan (free: limited regenerations/month; premium: weekly)          |
| POST   | `/meal-plans/:id/meals/:mealId/alternatives`     | 👤       | **Deterministic** swap candidates with similar macros (no AI call)                   |
| POST   | `/meal-plans/:id/meals/:mealId/swap`             | 👤       | Apply a swap → recomputed totals                                                     |
| PATCH  | `/meal-plans/:id/meals/:mealId`                  | 👤       | Adjust portions                                                                      |
| GET    | `/meal-plans/:id/shopping-list`                  | 👤       | Aggregated grocery list                                                              |
| GET    | `/meal-plans/:id/pdf`                            | 👤       | Downloadable plan (rendered server-side)                                             |
| GET    | `/food-logs?date=`                               | 👤       | Day log                                                                              |
| POST   | `/food-logs/sync`                                | 👤 🎫    | Offline-safe upsert (by clientId)                                                    |
| POST   | `/food-logs/from-plan`                           | 👤       | "Ate as planned" quick log                                                           |
| DELETE | `/food-logs/:id/entries/:entryId`                | 👤       | Remove entry                                                                         |
| POST   | `/food-photos`                                   | 👤 ⭐ 🎫 | _(v1.1)_ Upload ref → AI vision job → candidates (user must confirm)                 |
| POST   | `/food-photos/:id/confirm`                       | 👤       | User-corrected items/portions → food log                                             |

### 2.6 Tracking & progress

| Method                | Path                                          | Guard | Purpose                                                                                                                |
| --------------------- | --------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------- |
| GET                   | `/dashboard/today`                            | 👤    | One call for Home: today's workout, meals, calories/protein/water vs targets, streaks, pending proposals, coach prompt |
| POST                  | `/body-metrics` · GET `/body-metrics?from&to` | 👤    | Weight & measurements                                                                                                  |
| DELETE                | `/body-metrics/:id`                           | 👤    |                                                                                                                        |
| PUT                   | `/daily-logs/:date/water`                     | 👤    | Add/set water                                                                                                          |
| PUT                   | `/daily-logs/:date/sleep`                     | 👤    | Sleep entry                                                                                                            |
| POST                  | `/health-connect/sync`                        | 👤 🎫 | Batch steps/sleep from Health Connect                                                                                  |
| GET                   | `/daily-logs?from&to`                         | 👤    | Range                                                                                                                  |
| GET/POST/PATCH/DELETE | `/habits` · POST `/habits/:id/logs`           | 👤    | _(v1.1)_ Habits                                                                                                        |
| POST/GET/DELETE       | `/progress-photos`                            | 👤    | Upload via pre-signed URL; private                                                                                     |
| POST                  | `/uploads/presign`                            | 👤    | Pre-signed upload (purpose-scoped, size/type limited)                                                                  |
| GET                   | `/progress/summary?period=week                | month | quarter`                                                                                                               | 👤                               | Trends: weight EMA, rate/week, adherence, volume, PRs, sleep, intake |
| GET                   | `/progress/charts/:metric?from&to&bucket=day  | week` | 👤                                                                                                                     | Chart series (server-aggregated) |
| GET                   | `/progress/reports/weekly` · `/:weekStart`    | 👤    | Weekly reports (AI narrative for premium)                                                                              |
| POST                  | `/progress/export`                            | 👤 🎫 | PDF/CSV export job                                                                                                     |
| GET                   | `/streaks` · `/achievements`                  | 👤    | Gamification                                                                                                           |

### 2.7 AI coach & proposals

| Method                | Path                                | Guard | Purpose                                                                 |
| --------------------- | ----------------------------------- | ----- | ----------------------------------------------------------------------- |
| GET                   | `/coach/quota`                      | 👤    | Remaining credits today/month, rewarded-ad availability                 |
| GET/POST              | `/coach/conversations`              | 👤    | List / create                                                           |
| GET                   | `/coach/conversations/:id/messages` | 👤    | History (paginated)                                                     |
| POST                  | `/coach/conversations/:id/messages` | 👤 🎫 | Send → **SSE stream**                                                   |
| POST                  | `/coach/messages/:id/feedback`      | 👤    | 👍/👎 + reason                                                          |
| DELETE                | `/coach/conversations/:id`          | 👤    | Delete conversation                                                     |
| GET/POST/PATCH/DELETE | `/coach/memories`                   | 👤    | View/edit/delete consented memories                                     |
| GET                   | `/ai/jobs/:id`                      | 👤    | Poll AI job status                                                      |
| GET                   | `/proposals?status=pending`         | 👤    | Pending plan-change proposals                                           |
| POST                  | `/proposals/:id/accept` · `/reject` | 👤 🎫 | Apply (re-validated at apply time) / dismiss                            |
| POST                  | `/ads/rewarded/claim`               | 👤 🎫 | Exchange a server-side-verified AdMob reward (SSV callback) for credits |
| GET                   | `/webhooks/admob/ssv`               | 🔏    | AdMob server-side verification callback (ECDSA signature)               |

### 2.8 Billing

| Method | Path                                 | Guard | Purpose                                                             |
| ------ | ------------------------------------ | ----- | ------------------------------------------------------------------- |
| GET    | `/billing/offerings?platform=android | web`  | 👤                                                                  | Plans, prices, product IDs (server-controlled) |
| GET    | `/billing/subscription`              | 👤    | Current subscription, renewal date, status, grace info, manage link |
| GET    | `/billing/payments`                  | 👤    | Payment history + invoices                                          |
| POST   | `/billing/google/verify`             | 👤 🎫 | Verify + acknowledge Play purchase                                  |
| POST   | `/billing/google/restore`            | 👤    | Re-link owned purchases                                             |
| POST   | `/billing/razorpay/subscriptions`    | 👤 🎫 | Create Razorpay subscription → checkout params                      |
| POST   | `/billing/razorpay/verify`           | 👤    | Verify checkout signature                                           |
| POST   | `/billing/razorpay/cancel`           | 👤    | Cancel at period end                                                |
| POST   | `/webhooks/google-play`              | 🔏    | RTDN via Pub/Sub push (OIDC token verified)                         |
| POST   | `/webhooks/razorpay`                 | 🔏    | Razorpay webhooks (HMAC verified)                                   |

### 2.9 Notifications, content, support

| Method      | Path                                                      | Guard | Purpose                                                   |
| ----------- | --------------------------------------------------------- | ----- | --------------------------------------------------------- |
| POST/DELETE | `/devices`                                                | 👤    | Register/unregister push token                            |
| GET         | `/notifications` · POST `/notifications/:id/read`         | 👤    | In-app inbox                                              |
| GET/PUT     | `/notifications/preferences`                              | 👤    | Reminder times, categories, quiet hours                   |
| GET         | `/content/articles` · `/:slug`                            | 🔓    | Education content (also SEO)                              |
| POST        | `/feedback`                                               | 👤    | Rate plan/meal/exercise/app                               |
| GET/POST    | `/support/tickets` · POST `/support/tickets/:id/messages` | 👤    | Support                                                   |
| GET         | `/config/app`                                             | 🔓    | Min app version, maintenance flag, ad placements for tier |

### 2.10 Admin `/admin` (all 🛡, all writes audit-logged)

| Area               | Endpoints (permission)                                                                                                                                                                                                                                                                                                              |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth               | `POST /admin/auth/login` → `POST /admin/auth/2fa/verify`; `POST /admin/auth/2fa/setup`                                                                                                                                                                                                                                              |
| Users              | `GET /admin/users` (search, `users:read`; PII masked unless `users:pii:read`) · `GET /admin/users/:id` · `PATCH /admin/users/:id/status` (suspend) · `POST /admin/users/:id/grants` (comp premium/credits) · `POST /admin/users/:id/force-logout` · `POST /admin/users/:id/privacy-export` · **no endpoint exposes health answers** |
| Roles              | `GET/PUT /admin/roles` (`roles:write`, super_admin) · `GET/POST/PATCH /admin/staff`                                                                                                                                                                                                                                                 |
| Subscriptions      | `GET /admin/subscriptions` · `GET /admin/subscriptions/:id` (with raw provider state) · `POST /admin/subscriptions/:id/resync` · `POST /admin/payments/:id/refund` (Razorpay; `billing:refund`)                                                                                                                                     |
| Plans              | `GET/POST/PATCH /admin/subscription-plans` (`plans:write`)                                                                                                                                                                                                                                                                          |
| AI                 | `GET /admin/ai/usage` (by feature/model/day) · `GET /admin/ai/costs` · `GET/PUT /admin/ai/routing` (model per task) · `GET/PUT /admin/ai/prices` · `GET/PUT /admin/ai/quotas` · `GET /admin/ai/safety-events` (aggregates) · `GET /admin/ai/feedback` (thumbs-down queue, content shown only with user's consent flag)              |
| Content            | CRUD `/admin/exercises`, `/admin/foods`, `/admin/recipes` (nutrition auto-computed), `/admin/workout-templates`, `/admin/diet-templates`, `/admin/articles`, `/admin/achievements`; `POST /admin/foods/import` (CSV, validated, dry-run first); `POST /admin/:collection/:id/publish` (requires reviewer)                           |
| Feedback & support | `GET /admin/feedback` · `GET/PATCH /admin/support/tickets` · `POST /admin/support/tickets/:id/messages`                                                                                                                                                                                                                             |
| Notifications      | `GET/POST /admin/notification-campaigns` · `POST /:id/test` · `POST /:id/schedule`                                                                                                                                                                                                                                                  |
| Ads                | `GET/PUT /admin/ad-config`                                                                                                                                                                                                                                                                                                          |
| Config             | `GET/PUT /admin/system-config/:key` (feature flags, min version, maintenance)                                                                                                                                                                                                                                                       |
| Analytics          | `GET /admin/analytics/overview?from&to` (DAU, MAU, registrations, conversions, MRR, churn, AI usage/cost) · `/admin/analytics/funnel` · `/admin/analytics/cohorts` (v1.1)                                                                                                                                                           |
| Reports & audit    | `GET /admin/reports/:type/export` (CSV) · `GET /admin/audit-logs`                                                                                                                                                                                                                                                                   |

### 2.11 Ops

`GET /healthz` (liveness) · `GET /readyz` (Mongo + Redis) · `GET /v1/openapi.json` (non-prod or authenticated).

## 3. Rate limits (initial defaults, configurable)

| Scope                             | Limit                                                     |
| --------------------------------- | --------------------------------------------------------- |
| Global per IP                     | 300 req/min                                               |
| Per user                          | 120 req/min                                               |
| `/auth/login`, `/auth/password/*` | 5/min per IP+email, exponential lockout after 10 failures |
| `/auth/register`                  | 5/hour per IP                                             |
| AI chat send                      | 6/min per user + daily credit quota                       |
| AI job creation                   | 10/hour per user                                          |
| Uploads presign                   | 30/hour per user                                          |
| Webhooks                          | Unlimited, but signature-checked before any DB work       |

## 4. Example contracts

```ts
// packages/contracts/src/nutrition/meal-plan.ts (illustrative)
export const MealItem = z.object({
  refType: z.enum(['food', 'recipe']),
  refId: ObjectIdString,
  servingLabel: z.string().max(60),
  grams: z.number().positive().max(1500),
  quantity: z.number().positive().max(10),
});
export const Nutrients = z.object({
  kcal: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  fibreG: z.number().nonnegative(),
  uncertaintyPct: z.number().min(0).max(100),
});
export const DashboardToday = z.object({
  date: LocalDate,
  workout: TodayWorkout.nullable(),
  meals: z.array(PlannedMealSummary),
  intake: z.object({ consumed: Nutrients, target: Nutrients }),
  water: z.object({ ml: z.number(), targetMl: z.number() }),
  weeklyGoal: z.object({ workoutsDone: z.number(), workoutsPlanned: z.number(), loggingDays: z.number() }),
  streaks: z.array(Streak),
  pendingProposals: z.number(),
  coach: z.object({ suggestedPrompts: z.array(z.string()), creditsLeft: z.number() }),
});
```
