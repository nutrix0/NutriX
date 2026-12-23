# 03 · Database Design (MongoDB + Mongoose)

> These schemas will be reconciled with the **existing backend's collections** once that repo is shared (see 01 · G2). Existing data gets `migrate-mongo` scripts, not ad-hoc changes.

## 1. Conventions

- **IDs**: `_id: ObjectId` for server-created documents. Offline-created records (workout sessions, sets, logs) also carry `clientId: string` (ULID) with a unique index `{userId, clientId}` for idempotent sync.
- **Timestamps**: `createdAt`, `updatedAt` (Mongoose `timestamps: true`), stored in UTC.
- **Local day**: daily logs store `localDate: 'YYYY-MM-DD'` computed in the user's timezone at write time.
- **Units (canonical)**: kg, cm, g, ml, kcal, minutes, and paise for money.
- **Localized text**: `LocalizedText = { en: string; hi?: string }`.
- **Soft delete**: `deletedAt?: Date` only on content collections (foods, exercises, articles). User data is **hard-deleted** on account deletion (DPDP).
- **Schema versioning**: `schemaVersion: number` on collections that evolve. Migrations live in `apps/api/migrations` (`migrate-mongo`). Index definitions live in code and are synced by a migration step (not `autoIndex` in production).
- **Validation**: Mongoose schema validation plus Zod at the API edge. Mongo `$jsonSchema` validators on the most critical collections (users, subscriptions, payments) as defense in depth.
- **Encryption**: fields marked 🔒 are encrypted at the application level (AES-256-GCM) with the user's data key (see §11).
- **Multi-tenancy**: none. Every user-owned collection has `userId` as the first field of its main compound index.

## 2. Collection map

| Domain              | Collections                                                                                                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity & access   | `users`, `sessions`, `auth_tokens`, `user_keys`, `roles`                                                                                                                     |
| Profile & consent   | `profiles`, `health_profiles`, `consents`, `targets`                                                                                                                         |
| Exercise & workouts | `exercises`, `workout_templates`, `workout_plans`, `workout_sessions`, `personal_records`                                                                                    |
| Nutrition           | `foods`, `recipes`, `meal_plans`, `food_logs`, `diet_templates`                                                                                                              |
| Tracking            | `body_metrics`, `daily_logs`, `habits`, `habit_logs`, `progress_photos`                                                                                                      |
| AI                  | `ai_conversations`, `ai_messages`, `ai_memories`, `ai_usage`, `ai_jobs`, `plan_change_proposals`, `weekly_reports`, `ai_prompt_versions`, `ai_model_prices`, `safety_events` |
| Gamification        | `achievements`, `user_achievements`, `streaks`                                                                                                                               |
| Billing             | `subscription_plans`, `subscriptions`, `payments`, `billing_events`, `entitlement_grants`                                                                                    |
| Engagement          | `devices`, `notifications`, `notification_campaigns`, `articles`                                                                                                             |
| Support             | `support_tickets`, `feedback`                                                                                                                                                |
| Platform            | `system_config`, `ad_config`, `admin_audit_logs`, `analytics_daily`, `user_activity_days`, `privacy_requests`, `uploads`                                                     |

## 3. Identity & access

### `users`

```ts
{
  _id, email: string (lowercased), emailVerifiedAt?: Date,
  passwordHash?: string,                 // argon2id; absent for Google-only accounts
  authProviders: [{ provider: 'password'|'google'|'phone', providerUserId?: string, linkedAt }],
  phone?: { e164: string, verifiedAt?: Date },     // v1.1
  role: 'user'|'support'|'content_manager'|'analyst'|'admin'|'super_admin',
  status: 'active'|'suspended'|'pending_deletion'|'deleted',
  dob: Date, ageVerified: 'self_declared',
  locale: 'en'|'hi', timezone: string /* IANA */, units: 'metric'|'imperial',
  entitlement: {                         // denormalized cache, recomputed by billing service
    tier: 'free'|'premium', source?: 'google_play'|'razorpay'|'grant',
    expiresAt?: Date, inGrace: boolean, features: string[], computedAt: Date
  },
  mfa?: { totpSecret🔒: string, enabledAt: Date, recoveryCodeHashes: string[] }, // admins
  lastActiveAt?: Date, deletionScheduledAt?: Date,
  createdAt, updatedAt
}
```

Indexes: `{email:1}` unique; `{'authProviders.provider':1,'authProviders.providerUserId':1}` unique sparse; `{'phone.e164':1}` unique sparse; `{role:1}`; `{status:1, deletionScheduledAt:1}`; `{'entitlement.tier':1,'entitlement.expiresAt':1}`.

### `sessions`

```ts
{ _id, userId, familyId: string, refreshTokenHash: string, replacedBy?: ObjectId, usedAt?: Date,
  revokedAt?: Date, revokeReason?: string, device: { platform:'android'|'web'|'admin', model?, appVersion? },
  ipHash: string, userAgent?: string, expiresAt: Date, absoluteExpiresAt: Date, createdAt }
```

Indexes: `{refreshTokenHash:1}` unique; `{userId:1, revokedAt:1}`; `{familyId:1}`; TTL on `absoluteExpiresAt`.

### `auth_tokens` (email verification, password reset, OTP)

`{ _id, userId?, email?, purpose: 'verify_email'|'reset_password'|'login_otp'|'change_email', tokenHash, attempts, expiresAt, consumedAt? }`. TTL on `expiresAt`; `{purpose:1, tokenHash:1}`.

### `user_keys`

`{ _id, userId (unique), wrappedDataKey: Buffer, kmsKeyId: string, algorithm: 'AES-256-GCM', createdAt, rotatedAt? }`. Deleting this document crypto-shreds the user's encrypted fields, including in backups.

### `roles`

`{ _id, name (unique), permissions: string[], description, updatedBy }`. Seeded by migration.

## 4. Profile & consent

### `profiles` (fitness profile, non-sensitive)

```ts
{
  _id, userId (unique), displayName: string,
  sexForCalc?: 'male'|'female'|'unspecified', gender?: string,
  heightCm: number, currentWeightKg: number, targetWeightKg?: number,
  goal: 'weight_loss'|'fat_loss'|'muscle_gain'|'weight_gain'|'strength'|'general_fitness'|'endurance'|'mobility',
  secondaryGoals?: string[],
  experience: 'beginner'|'intermediate'|'advanced',
  activityLevel: 'sedentary'|'light'|'moderate'|'active'|'very_active',
  dailyActivity?: 'desk'|'standing'|'manual_labour'|'mixed',
  workout: { location: 'gym'|'home'|'both', daysPerWeek: 1..7, preferredDays: number[] /*0=Sun*/,
             sessionMinutes: 15|20|30|45|60|75|90, equipment: string[] /* equipment codes */ },
  diet: { type: 'vegetarian'|'eggetarian'|'non_vegetarian'|'vegan', jainFriendly?: boolean,
          allergies: string[] /* allergen codes */, restrictions: string[], dislikedFoodIds: ObjectId[],
          cuisines: string[] /* 'north_indian','south_indian','bengali','gujarati','maharashtrian','punjabi',... */,
          mealsPerDay: 3|4|5|6, budget: 'low'|'medium'|'high', monthlyFoodBudgetInr?: number,
          region?: string /* state code, used for local/seasonal availability */ },
  lifestyle: { sleepHours?: number, stressLevel?: 1..5, waterLitresBaseline?: number },
  onboarding: { completedSteps: string[], completedAt?: Date, version: number },
  schemaVersion, createdAt, updatedAt
}
```

Indexes: `{userId:1}` unique.

### `health_profiles` (private, encrypted)

```ts
{
  _id, userId (unique), questionnaireVersion: string,
  answers🔒: {                           // encrypted blob (JSON), never queried directly
    conditions: Array<'diabetes_t1'|'diabetes_t2'|'prediabetes'|'hypothyroid'|'hyperthyroid'|'hypertension'
      |'pcos'|'heart_condition'|'asthma'|'kidney'|'liver'|'eating_disorder_history'|'other'>,
    medications: { takesMedication: boolean, categories?: string[], insulin?: boolean, notes?: string },
    injuries: Array<{ area: 'knee'|'lower_back'|'shoulder'|'neck'|'wrist'|'ankle'|'hip'|'elbow'|'other', recent: boolean, notes?: string }>,
    pregnancy?: 'pregnant'|'postpartum_lt_6m'|'trying'|'no'|'na',
    parq: Record<string, boolean>,      // PAR-Q+-style readiness answers
    doctorClearance?: { attested: boolean, attestedAt?: Date },
    freeText?: string
  },
  // Derived, NOT encrypted, minimal, needed for filtering without decrypting:
  riskLevel: 'low'|'moderate'|'high',
  constraintTags: string[],             // e.g. 'no_high_impact','no_spinal_loading','no_overhead','calorie_floor_strict','no_valsalva_max'
  requiresClearance: boolean,
  assessedAt: Date, assessorVersion: string,
  schemaVersion, createdAt, updatedAt
}
```

Indexes: `{userId:1}` unique; `{riskLevel:1}` (aggregate counts only).

### `consents` (append-only ledger)

```ts
{ _id, userId, purpose: 'terms'|'privacy_notice'|'health_data_processing'|'ai_processing'|'ai_memory'
    |'marketing_push'|'marketing_email'|'personalized_ads'|'analytics',
  granted: boolean, noticeVersion: string, locale, channel: 'android'|'web',
  ipHash?: string, createdAt }
```

Indexes: `{userId:1, purpose:1, createdAt:-1}`. Current state = latest row per purpose (cached on read).

### `targets` (deterministic outputs, versioned history)

```ts
{ _id, userId, effectiveFrom: Date, reason: 'onboarding'|'weekly_adjustment'|'manual'|'goal_change',
  engineVersion: string,
  bmr: number, tdee: number, calories: number, calorieRange: [number, number],
  proteinG: number, carbsG: number, fatG: number, fibreG: number, waterMl: number,
  weeklyWeightChangeKg: number,          // planned, bounded by safety rules
  training: { sessionsPerWeek, weeklySetsPerMuscle: Record<string,[min,max]>, intensityCap: 'low'|'moderate'|'high' },
  safetyNotes: string[], proposalId?: ObjectId, createdAt }
```

Indexes: `{userId:1, effectiveFrom:-1}`.

## 5. Exercise & workouts

### `exercises` (content, admin-managed)

```ts
{ _id, slug (unique), name: LocalizedText, aliases: string[],
  primaryMuscles: string[], secondaryMuscles: string[],      // codes: chest, lats, quads, glutes...
  movementPattern: 'squat'|'hinge'|'lunge'|'push_h'|'push_v'|'pull_h'|'pull_v'|'carry'|'core'|'rotation'|'cardio'|'mobility',
  equipment: string[], location: Array<'gym'|'home'>, difficulty: 1..5, impact: 'low'|'medium'|'high',
  mechanics: 'compound'|'isolation', unilateral: boolean,
  trackingType: 'weight_reps'|'reps'|'time'|'distance_time',
  contraindicationTags: string[],        // matched against health_profiles.constraintTags
  instructions: LocalizedText[], cues: LocalizedText[], commonMistakes: LocalizedText[],
  media: { thumbnailUrl, imageUrls: string[], videoUrl?, license: string },
  regressionIds: ObjectId[], progressionIds: ObjectId[], alternativeIds: ObjectId[],
  status: 'draft'|'published', reviewedBy?: string, deletedAt?, schemaVersion, createdAt, updatedAt }
```

Indexes: `{slug:1}` unique; `{status:1, location:1, equipment:1}`; `{primaryMuscles:1}`; `{contraindicationTags:1}`; text index on `name.en, name.hi, aliases`.

### `workout_templates` (admin-curated program skeletons)

`{ _id, code, name: LocalizedText, goal[], experience[], location, daysPerWeek, sessionMinutes, split: 'full_body'|'upper_lower'|'ppl'|'bro'|'home_circuit'|..., days: [{ dayIndex, focus, slots: [{ pattern|exerciseId, sets:[min,max], reps:[min,max], restSec, rpe? }] }], status, version }`

### `workout_plans` (a user's active/archived plan)

```ts
{ _id, userId, status: 'active'|'archived'|'draft', source: 'ai'|'template'|'custom'|'ai_adjusted',
  name, goal, startDate: Date, weeks: number, templateId?, parentPlanId?,
  schedule: [{ weekday: 0..6, dayIndex }],
  days: [{ dayIndex, title, focusMuscles: string[], estimatedMinutes,
    items: [{ itemId, exerciseId, order, supersetGroup?, sets: number, repRange: [number,number],
              targetRpe?: number, restSec: number, startingLoadKg?: number, notes?: LocalizedText,
              progression: { scheme: 'double_progression'|'linear'|'time'|'none', incrementKg?: number } }] }],
  generation?: { aiJobId, model, promptVersion, validatorVersion, warnings: string[] },
  version: number, createdAt, updatedAt }
```

Indexes: `{userId:1, status:1}`; partial unique `{userId:1}` where `status:'active'`.

### `workout_sessions` (logged workouts, offline-synced)

```ts
{ _id, userId, clientId (ULID), planId?, dayIndex?, localDate, startedAt, endedAt?, status: 'in_progress'|'completed'|'abandoned',
  exercises: [{ exerciseId, order, sets: [{ clientSetId, setType: 'warmup'|'working'|'drop'|'failure',
      weightKg?, reps?, durationSec?, distanceM?, rpe?, completedAt }] , notes? }],
  totals: { volumeKg: number, setCount: number, durationMin: number, muscleSets: Record<string, number> }, // server-computed
  perceivedEffort?: 1..10, mood?: 1..5, notes?, deviceTime: Date, syncedAt, createdAt, updatedAt }
```

Indexes: `{userId:1, clientId:1}` unique; `{userId:1, localDate:-1}`; `{userId:1, 'exercises.exerciseId':1, startedAt:-1}`.

### `personal_records`

`{ _id, userId, exerciseId, type: 'max_weight'|'e1rm'|'max_reps_at_weight'|'max_volume_session'|'best_time', value, unit, sessionId, achievedAt }`. Indexes: `{userId:1, exerciseId:1, type:1, achievedAt:-1}`.

## 6. Nutrition

### `foods` (atomic foods and packaged items)

```ts
{ _id, slug (unique), name: LocalizedText, aliases: string[] /* incl. regional names, Hinglish */,
  category: 'cereal'|'pulse'|'vegetable'|'fruit'|'dairy'|'egg'|'meat'|'fish'|'nut_seed'|'oil_fat'|'beverage'|'packaged'|'sweet'|'spice',
  dietType: 'vegan'|'vegetarian'|'eggetarian'|'non_vegetarian',  // most permissive diet that may eat it
  jainFriendly: boolean, allergens: string[] /* 'milk','gluten','peanut','tree_nut','soy','egg','fish','shellfish','sesame','mustard' */,
  per100g: { kcal, proteinG, carbsG, fatG, fibreG, sugarG?, sodiumMg?, ... },
  servings: [{ label: LocalizedText /* '1 medium roti', '1 katori (150 ml)' */, grams: number, default?: boolean }],
  quality: { source: 'IFCT2017'|'INDB'|'USDA'|'OFF'|'label'|'computed'|'estimated', grade: 'A'|'B'|'C', uncertaintyPct: number },
  costTier: 1..3, seasonality?: number[] /* months */, regions?: string[],
  barcode?: string[], brand?: string,
  status: 'draft'|'published', reviewedBy?, deletedAt?, schemaVersion, createdAt, updatedAt }
```

Indexes: `{slug:1}` unique; `{barcode:1}` sparse; `{status:1, dietType:1, category:1}`; `{allergens:1}`; text index on `name.en, name.hi, aliases`. Atlas Search with autocomplete is a later upgrade.

### `recipes` (Indian dishes = ingredients + method)

```ts
{ _id, slug, name: LocalizedText, cuisine: string[], mealSlots: Array<'breakfast'|'lunch'|'snack'|'dinner'|'pre_workout'|'post_workout'>,
  dietType, jainFriendly, allergens: string[] /* derived from ingredients */,
  ingredients: [{ foodId, grams, optional?: boolean }], yieldServings: number,
  servings: [{ label: LocalizedText, grams: number }],
  nutritionPerServing: {...}, nutritionPer100g: {...},     // COMPUTED by fitness-engine on save, never hand-entered
  uncertaintyPct: number,                                   // propagated from ingredients + cooking-loss factor
  prepMinutes, difficulty: 1..3, steps: LocalizedText[], costTier, tags: string[] /* 'high_protein','no_cook','tiffin_friendly' */,
  status, reviewedBy?, schemaVersion, createdAt, updatedAt }
```

Indexes: `{slug:1}` unique; `{status:1, dietType:1, mealSlots:1, costTier:1}`; `{cuisine:1}`; `{allergens:1}`; `{tags:1}`; text index.

### `meal_plans`

```ts
{ _id, userId, status: 'active'|'archived'|'draft', source: 'ai'|'template'|'ai_adjusted'|'custom',
  weekStart: Date /* local Monday */, targetsId: ObjectId,
  days: [{ localDate, meals: [{ slot, items: [{ refType: 'food'|'recipe', refId, servingLabel, grams, quantity }],
           totals: Nutrients /* computed */, prepNote?: LocalizedText }],
           totals: Nutrients, deltaFromTarget: { kcal, proteinG } }],
  shoppingList?: [{ foodId, grams }],
  generation?: { aiJobId, model, promptVersion, validatorVersion, warnings: string[] },
  version, createdAt, updatedAt }
```

Indexes: `{userId:1, status:1, weekStart:-1}`.

### `food_logs`

`{ _id, userId, clientId, localDate, slot, entries: [{ refType, refId?, customName?, grams, nutrients: Nutrients /* snapshot at log time */, source: 'plan'|'search'|'barcode'|'photo'|'quick_add', photoAnalysisId? }], createdAt, updatedAt }`
Indexes: `{userId:1, clientId:1}` unique; `{userId:1, localDate:-1}`.

### `diet_templates`

Admin-curated weekly meal skeletons by diet type/goal/budget. They serve as the deterministic fallback and the free-tier plan source. `{ _id, code, dietType, goal[], budget, cuisine[], calorieBand: [min,max], days: [...same shape as meal_plans.days but scalable...], status, version }`

## 7. Tracking

### `body_metrics`

`{ _id, userId, clientId, measuredAt, localDate, weightKg?, waistCm?, chestCm?, armCm?, hipCm?, thighCm?, neckCm?, bodyFatPct?, source: 'manual'|'health_connect'|'smart_scale', note? }`
Indexes: `{userId:1, measuredAt:-1}`; `{userId:1, clientId:1}` unique.

### `daily_logs` (one doc per user per day, the dashboard's main read)

```ts
{ _id, userId, localDate, waterMl: number, waterEntries: [{ ml, at }],
  sleep?: { hours, quality?: 1..5, bedtime?, wake?, source }, steps?: { count, source, syncedAt },
  nutritionTotals: Nutrients /* recomputed from food_logs */, workoutCompleted: boolean, workoutSessionIds: ObjectId[],
  habitsDone: number, mood?: 1..5, energy?: 1..5, updatedAt }
```

Indexes: `{userId:1, localDate:-1}` unique.

### `habits`, `habit_logs`

`habits: { _id, userId, code|customName, schedule: { daysOfWeek }, target?, active }` · `habit_logs: { _id, userId, habitId, localDate, done, value? }` with `{userId:1, habitId:1, localDate:1}` unique.

### `progress_photos`

`{ _id, userId, takenAt, pose: 'front'|'side'|'back', storageKey (private bucket, SSE), blurhash?, consentVersion }`. Never sent to the AI unless the user explicitly asks, and never shown to support staff.

## 8. AI

### `ai_conversations` / `ai_messages`

```ts
ai_conversations: { _id, userId, title?, locale, status: 'open'|'archived', lastMessageAt, messageCount, createdAt }
ai_messages: { _id, conversationId, userId, role: 'user'|'assistant'|'system_notice',
  content: string, toolCalls?: [{ name, input, resultSummary }], proposalIds?: ObjectId[],
  safety?: { flags: string[], action: 'none'|'caveat'|'redirect'|'block' },
  usageId?: ObjectId, feedback?: 'up'|'down', createdAt }
```

Indexes: `{userId:1, lastMessageAt:-1}`; `{conversationId:1, createdAt:1}`. Retention: messages older than 12 months are summarized and pruned (configurable, disclosed).

### `ai_memories` (consented long-term facts)

`{ _id, userId, kind: 'preference'|'constraint'|'goal'|'context', key, value: string, source: 'chat'|'profile'|'user_added', sourceMessageId?, confidence, active: boolean, createdAt, updatedAt }`
Only written when the `ai_memory` consent is granted. Users can view, edit and delete these in Settings. Indexes: `{userId:1, active:1}`; `{userId:1, key:1}` unique.

### `ai_usage` (ledger, one row per provider call)

```ts
{ _id, userId?, feature: 'coach_chat'|'workout_plan'|'meal_plan'|'weekly_analysis'|'food_photo'|'safety_triage'|'memory_extract'|'translate',
  provider: 'anthropic'|..., model, promptVersion, batch: boolean,
  inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, costUsdMicros: number /* computed from ai_model_prices */,
  creditsCharged: number, latencyMs, status: 'ok'|'error'|'refused'|'invalid_output'|'fallback',
  requestId?, jobId?, createdAt }
```

Indexes: `{userId:1, createdAt:-1}`; `{feature:1, createdAt:-1}`; `{createdAt:-1}`. Raw rows are kept for 13 months, then rolled up.

### `ai_jobs`

`{ _id, userId, type, status: 'queued'|'running'|'succeeded'|'failed'|'needs_review', input: {...ids & params...}, resultRef?: { collection, id }, attempts, errors: [{ at, code, message }], startedAt, finishedAt }`

### `plan_change_proposals`

```ts
{ _id, userId, source: 'weekly_analysis'|'coach_chat'|'system', target: 'targets'|'workout_plan'|'meal_plan',
  severity: 'minor'|'major', summary: LocalizedText, rationale: LocalizedText,
  diff: [{ path, from, to }], status: 'pending'|'accepted'|'rejected'|'expired'|'auto_applied',
  validatorResult: { ok: boolean, warnings: string[] }, expiresAt, decidedAt?, createdAt }
```

Indexes: `{userId:1, status:1, createdAt:-1}`; TTL-free (expiry handled by job).

### `weekly_reports`

`{ _id, userId, weekStart, metrics: { adherenceWorkoutPct, adherenceNutritionPct, avgCalories, avgProteinG, avgSleepH, avgSteps, weightTrendKgPerWeek, weightEma, volumeByMuscle, prs: [...] } /* deterministic */, narrative?: LocalizedText /* AI, premium */, proposalIds: ObjectId[], generatedBy: 'deterministic'|'ai', usageId?, createdAt }`. Unique `{userId:1, weekStart:1}`.

### `ai_prompt_versions`, `ai_model_prices`, `safety_events`

- `ai_prompt_versions`: `{ feature, version, templateHash, schemaHash, model, active, notes, createdAt }`. This is an audit trail. The templates themselves live in code.
- `ai_model_prices`: `{ provider, model, inputPerMTokUsd, outputPerMTokUsd, cacheReadPerMTokUsd, cacheWritePerMTokUsd, batchDiscountPct, effectiveFrom }`, editable by admins.
- `safety_events`: `{ userId, source: 'chat'|'screening'|'plan_validator'|'photo', category, severity, action, messageId?, createdAt }`. No content is stored, only categories, so safety can be monitored without hoarding sensitive text.

## 9. Gamification

- `achievements`: `{ code, name: LocalizedText, description: LocalizedText, icon, rule: { type: 'streak'|'count'|'pr'|'milestone', metric, threshold }, active }`
- `user_achievements`: `{ userId, achievementCode, earnedAt, context? }`, unique `{userId, achievementCode}`
- `streaks`: `{ userId, type: 'workout'|'logging'|'water', current, longest, lastLocalDate, freezesAvailable }`, unique `{userId, type}`

## 10. Billing

### `subscription_plans`

```ts
{ _id, code: 'free'|'premium_monthly'|'premium_yearly', tier: 'free'|'premium', interval?: 'month'|'year',
  features: string[], limits: { aiCreditsPerDay: number, aiCreditsPerMonth: number, mealPlanRegensPerWeek: number, foodPhotosPerDay: number, ... },
  prices: [{ provider: 'google_play', productId, basePlanId, offerIds?: string[] },
           { provider: 'razorpay', planId, amountPaise, currency: 'INR' }],
  displayPrice: { amountPaise, currency }, trialDays?: number, active, sortOrder }
```

### `subscriptions`

```ts
{ _id, userId, planCode, provider: 'google_play'|'razorpay',
  providerRef: { purchaseTokenHash?, purchaseToken🔒?, orderId?, razorpaySubscriptionId?, razorpayCustomerId? },
  status: 'pending'|'active'|'in_grace'|'on_hold'|'paused'|'canceled'|'expired'|'revoked',
  autoRenew: boolean, startedAt, currentPeriodStart, currentPeriodEnd, graceUntil?, canceledAt?, cancelReason?,
  trial?: { endsAt }, linkedObfuscatedAccountId?: string,
  lastVerifiedAt, lastEventAt, rawStateSnapshot: object /* last provider state, for support */, createdAt, updatedAt }
```

Indexes: `{userId:1, status:1}`; `{'providerRef.purchaseTokenHash':1}` unique sparse; `{'providerRef.razorpaySubscriptionId':1}` unique sparse; `{status:1, currentPeriodEnd:1}` (expiry sweeps).

### `payments`

`{ _id, userId, subscriptionId, provider, providerPaymentId (unique per provider), amountPaise, currency, taxPaise?, status: 'captured'|'failed'|'refunded'|'partially_refunded', method?: 'upi'|'card'|'netbanking'|'play', invoiceNumber?, invoiceUrl?, paidAt, refundedAt? }`
Indexes: `{provider:1, providerPaymentId:1}` unique; `{userId:1, paidAt:-1}`.

### `billing_events` (idempotent inbox)

`{ _id, provider, eventId, type, receivedAt, payload: object, signatureValid: boolean, status: 'received'|'processed'|'failed'|'ignored', error?, processedAt? }`. Unique `{provider:1, eventId:1}`. Kept 18 months.

### `entitlement_grants`

Admin or support comps, promo grants and rewarded-ad credits: `{ userId, kind: 'premium'|'ai_credits', amount?, startsAt, endsAt, reason, grantedBy }`.

**Entitlement computation** (pure function in the billing module): active/in-grace subscriptions ∪ active grants → `{ tier, features, expiresAt }`. It's written to `users.entitlement` and the Redis cache whenever a billing event, grant or expiry sweep happens.

## 11. Engagement, support, platform

- `devices`: `{ userId, platform, expoPushToken?, fcmToken?, appVersion, locale, lastSeenAt, disabledAt? }`, unique on the token.
- `notifications`: `{ userId, type, title: LocalizedText, body: LocalizedText, data, channel: 'push'|'in_app'|'email', status, scheduledFor, sentAt?, readAt?, campaignId? }`
- `notification_campaigns`: admin-created segments plus schedule.
- `articles`: `{ slug, title: LocalizedText, body: LocalizedText /* MDX */, tags, coverUrl, seo: { metaTitle, metaDescription }, status, publishedAt, reviewedBy }`
- `support_tickets`: `{ userId, subject, category, status: 'open'|'pending_user'|'resolved'|'closed', priority, messages: [{ from: 'user'|'agent', agentId?, body, at }], assigneeId? }`
- `feedback`: `{ userId?, context: 'plan'|'meal'|'exercise'|'ai_message'|'app', refId?, rating, comment?, createdAt }`
- `system_config`: `{ key (unique), value, description, updatedBy, updatedAt }`, covering feature flags, quota defaults, the model routing table, minimum app version and maintenance mode.
- `ad_config`: `{ platform, placements: [{ code, enabled, unitId, frequencyCapPerDay, minSessionSeconds }], rewarded: { enabled, creditsPerView, maxPerDay } }`
- `admin_audit_logs` (append-only): `{ actorId, actorRole, action, targetType, targetId, before?, after? /* redacted */, ipHash, at }`
- `analytics_daily`: `{ date, dau, mau, wau, newUsers, onboardingCompleted, trialsStarted, conversions, activeSubscribers, mrrPaise, churnedSubscribers, churnRate, aiCostUsdMicros, aiCalls, byFeature: {...} }`, unique on `date`.
- `user_activity_days`: `{ userId, localDate }` unique, for exact DAU/MAU counts. TTL 400 days.
- `privacy_requests`: `{ userId, type: 'export'|'delete'|'correct', status, requestedAt, completedAt?, artifactKey? }`
- `uploads`: `{ userId, purpose, storageKey, mime, bytes, status: 'pending'|'verified'|'rejected', expiresAt }`. TTL on pending uploads.

## 12. Encryption design (🔒 fields)

- **Envelope encryption**: each user has a 256-bit data key (DEK), stored only _wrapped_ by a KMS master key (`user_keys`). A short-lived in-memory cache of unwrapped DEKs (LRU, 5 min) avoids a KMS call per request.
- **Algorithm**: AES-256-GCM with a 96-bit random nonce. The ciphertext format is `v1:{keyVersion}:{nonce}:{ciphertext}:{tag}`, and `userId + field path` are bound as AAD, so ciphertext cannot be swapped between users or fields.
- **What is encrypted**: health questionnaire answers, medical free text, purchase tokens, admin TOTP secrets.
- **Deletion**: deleting `user_keys` makes all 🔒 fields for that user unreadable everywhere, including existing backups. That covers erasure in backups we cannot rewrite.
- **Development**: a local master key from env. **Production**: AWS KMS (or GCP KMS).
- Queryable, non-sensitive derived values (`riskLevel`, `constraintTags`) are deliberately kept in the clear and minimal.

## 13. Data lifecycle & retention (summary)

| Data                                 | Retention                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------- |
| Account + fitness data               | Until deletion request (+30-day undo window), then hard delete                          |
| Health profile                       | Same as above, plus crypto-shred                                                        |
| AI chat messages                     | 12 months rolling (configurable), then summarized                                       |
| `ai_usage` raw                       | 13 months, then aggregated                                                              |
| Billing records (payments, invoices) | 8 years (Indian tax/accounting law), minimized and pseudonymized after account deletion |
| Security logs (auth, admin audit)    | ≥ 1 year (DPDP Rules / CERT-In expectations)                                            |
| Backups                              | 30 days daily snapshots + PITR 7 days                                                   |
