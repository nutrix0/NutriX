# 05 · AI Service Architecture

## 1. Principles

1. **AI selects, the engine computes, the validator gates.** The model chooses from _our_ data (food, recipe and exercise IDs), and deterministic code calculates every number shown to the user.
2. **No AI call for anything a formula can do**: BMR/TDEE, macros, BMI, meal totals, swaps, overload targets, streaks, trends and charts are all deterministic.
3. **Safety rules run before and after the model.** Inputs are pre-filtered (contraindications, allergens, diet type). Outputs are validated (calorie floor, volume caps, allergens). Neither depends on the prompt.
4. **Structured output everywhere except chat prose.** Every generation returns JSON that matches a Zod schema (sent to the provider as JSON Schema with strict structured outputs). Invalid output is rejected or repaired, never shown.
5. **Provider-independent.** Business modules call `AIService`, never an SDK. Claude is the first adapter.
6. **Minimal data to the provider.** No name, email, phone or exact DOB. We send a pseudonymous ID, age band, and only the health constraints relevant to the task (as tags, not free text).
7. **Every call is metered** (tokens, cost, credits, latency, outcome) and attributed to user + feature.

## 2. Layering

```
apps/api/src/modules/ai/
├── provider/                 # provider-independent interfaces
│   ├── types.ts              # AIProvider, StructuredRequest, ChatRequest, ChatEvent, Usage
│   ├── anthropic.provider.ts # Claude adapter (@anthropic-ai/sdk)
│   ├── fixture.provider.ts   # recorded responses for tests only (not registered in prod builds)
│   └── registry.ts           # provider lookup by id
├── router/model-router.ts    # task → {provider, model, effort, maxTokens, batchable}; from system_config
├── prompts/                  # versioned templates per feature (code, reviewed in PRs)
│   ├── workout-plan/v1.ts
│   ├── meal-plan/v1.ts
│   ├── coach-chat/v1.ts
│   ├── weekly-analysis/v1.ts
│   ├── safety-triage/v1.ts
│   └── food-photo/v1.ts
├── schemas/                  # Zod output schemas (from packages/contracts) → JSON Schema
├── validators/               # domain validators (plan rules, allergen, safety, variety)
├── safety/                   # pre-screen rules + classifier, escalation responses
├── context/                  # context builders (profile summary, memories, recent stats)
├── quota/                    # credit accounting, entitlement-aware limits
├── usage/                    # ledger writer, cost calculator (ai_model_prices)
├── cache/                    # result cache (hash of normalized inputs)
└── ai.service.ts             # the only entrypoint other modules use
```

### 2.1 Provider interface (sketch)

```ts
export interface AIProvider {
  readonly id: 'anthropic' | (string & {});
  generateStructured<T>(req: StructuredRequest<T>): Promise<StructuredResult<T>>;
  streamChat(req: ChatRequest): AsyncIterable<ChatEvent>; // text deltas, tool calls, usage, stop
  submitBatch?(reqs: BatchItem[]): Promise<{ batchId: string }>; // async discount path
  getBatchResults?(batchId: string): AsyncIterable<BatchResult>;
  countTokens?(req: CountRequest): Promise<number>;
}

export interface StructuredRequest<T> {
  task: AITask; // used by router + ledger
  system: PromptPart[]; // stable parts first (cacheable)
  input: PromptPart[]; // per-request content (text, images)
  schema: z.ZodType<T>; // converted to JSON Schema for the provider
  model: ModelSpec; // resolved by router
  maxOutputTokens: number;
  metadata: { userRef: string; jobId?: string; promptVersion: string };
}
export type StructuredResult<T> =
  | { ok: true; data: T; usage: Usage; raw?: unknown }
  | {
      ok: false;
      reason: 'invalid_output' | 'refused' | 'max_tokens' | 'provider_error' | 'timeout';
      usage?: Usage;
      detail?: string;
    };
```

The Claude adapter maps this onto the Messages API: system prompt with cache breakpoints, `output_config.format` structured outputs (or strict tools in chat), streaming for long outputs, Message Batches for weekly analysis, and handling of the `refusal` stop reason. Exact SDK usage is checked against the current Anthropic docs when Phase 6 starts; the interface keeps those details out of business code.

## 3. Model routing (configurable in admin, values stored in `system_config`)

Routing follows task complexity and **the ₹29/month price point** (doc 09 §2.2). **These are defaults to validate with evals in Phase 6.** Phase 6 compares Haiku 5.5 against Sonnet 5.5 and Opus 5.5 at lower effort on the same eval set, so the quality cost of the cheap route is measured, not assumed. Routes are configuration (`system_config`), so changing a model needs no deploy.

| Task                            | Premium tier (₹29/month)                                                                                            | Free tier                              | Why                                                                                                   | Mode                                            |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Workout plan generation         | Claude Haiku 5.5 (`claude-haiku-5-5`); one escalation retry on Sonnet 5.5 (`claude-sonnet-5-5`) if validation fails | Haiku 5.5, else deterministic template | Validators + deterministic programming rules carry the load; the model picks from a pre-filtered list | Async job, structured output                    |
| Weekly meal plan generation     | Haiku 5.5; one Sonnet 5.5 escalation on validation failure                                                          | Haiku 5.5 (1/month), else template     | Hardest constraint mix; portion fitting is deterministic                                              | Async job, structured output                    |
| Weekly progress analysis        | Haiku 5.5                                                                                                           | Deterministic report only              | Narrative over pre-computed metrics                                                                   | **Batch API (≈50% cheaper)**, structured output |
| Coach chat                      | Haiku 5.5                                                                                                           | Haiku 5.5 (lower cap)                  | Cost must fit ₹29 pricing (doc 09 §2.4)                                                               | Streaming, read-only tools                      |
| Safety triage / intent classify | Haiku 5.5                                                                                                           | Haiku 5.5                              | Very cheap, fast; supplements deterministic rules                                                     | Structured output                               |
| Memory extraction               | Haiku 5.5                                                                                                           | Haiku 5.5                              | Small structured extraction after a conversation                                                      | Async, batched                                  |
| Food photo recognition _(v1.1)_ | Haiku 5.5 vision if it passes the photo eval, else Sonnet 5.5 (low cap)                                             | n/a                                    | Image understanding mapped to food IDs                                                                | Async job, structured output                    |

Every route passes the **same validators and safety eval**. A cheaper model is only used where it passes them, and validators plus deterministic portion fitting carry the numerical and safety load whichever model runs.

Reference list prices (Anthropic first-party, USD per million tokens, input / output): **Opus 5.5 $4 / $20 · Sonnet 5.5 $2 / $10 · Haiku 5.5 $0.10 / $0.50.** Cache reads are much cheaper than fresh input, and the Batch API is ~50% off. Prices live in `ai_model_prices` and are re-checked before launch. See doc 09 for per-user cost.

**Fallbacks**: if the provider returns a refusal or an outage, the router retries once on the configured fallback (Anthropic's server-side fallback option where available, or the next model in the route). If that also fails, plan generation falls back to the **deterministic template generator**, which uses real templates and real numbers and is labelled "standard plan". Chat shows a clear "coach unavailable" state. A second provider can be added as a route target without touching business code.

## 4. Pipelines

### 4.1 Meal plan generation

```
1. targets   = fitnessEngine.computeTargets(profile, healthConstraints)          [deterministic]
2. candidates = nutritionRepo.candidateSet({ dietType, allergens✗, restrictions✗, dislikes✗,
                 cuisines, budgetTier, region, season, mealSlots })               [deterministic, ~120–200 items]
                 → compact table: id | name | slot | kcal/P/C/F per serving | costTier | tags
3. prompt    = mealPlan.v1({ targets, mealsPerDay, cuisine prefs, variety rules, locale }, candidates)
4. draft     = ai.generateStructured(MealPlanDraftSchema)     // items = {refId, servings} only; no numbers trusted
5. portioned = fitnessEngine.fitPortions(draft, targets)       // scale servings to hit kcal ±5%, protein ≥ 95%
6. result    = validators.mealPlan(portioned, profile, health)
     ✓ every refId exists, is published, matches diet type, has no allergen conflict
     ✓ daily kcal within [floor, target+5%]; protein ≥ 90% target; fat ≥ 20% kcal; fibre ≥ minimum
     ✓ variety: same recipe ≤ 3×/week, no identical consecutive days
     ✓ budget tier respected; prep time within preference
7. if !ok → one repair round (validator errors fed back to model) → re-validate
   if still !ok → deterministic template-based plan (diet_templates) + log 'fallback'
8. save meal_plans (with generation provenance) → notify user
```

**Swaps** (`/alternatives`) never call the AI. They do a nearest-neighbour search in macro space within the same slot and constraints, then re-portion.

### 4.2 Workout plan generation

1. Deterministic: choose a split template from days/week, session length, experience, goal and location. Compute weekly set ranges per muscle and an intensity cap from the health constraints.
2. Candidate exercises = the library filtered by equipment, location, difficulty ≤ experience+1, and **minus every exercise whose `contraindicationTags` intersect the user's `constraintTags`**.
3. The model fills slots with exercise IDs plus sets/reps/rest within the allowed ranges, and writes short cues (en/hi).
4. Validator: IDs exist and are allowed; weekly sets per muscle within the band; session time estimate ≤ available minutes; no consecutive heavy days for the same muscle group; beginners get no advanced lifts; impact level matches constraints.
5. Repair → fallback to a pure template if needed.
6. **Progressive overload is deterministic** (double progression: when all sets hit the top of the rep range at target RPE, add the smallest increment next session; deload after 2 failed sessions). The AI only _explains_ it in chat.

### 4.3 Coach chat

```
user message
 → quota.reserve(credits by feature)            (429 AI_QUOTA_EXCEEDED with rewarded-ad option for free tier)
 → safety.prescreen(text)                       deterministic regex/keyword lists (en/hi/Hinglish)
                                                + Haiku triage when uncertain → category
     emergency / self-harm / eating-disorder / medication-change / minor / PED → scripted safe response,
     helplines (112; Tele-MANAS 14416), safety_event logged, model not called (or called with strict mode)
 → context.build():
     [cached] system prompt (persona, scope, safety rules, style, locale rules)
     [cached per user] profile summary + constraint tags + consented memories
     [fresh]  today's/this week's computed stats, active plan summary
     [window] last ~12 messages (older turns summarized)
 → provider.streamChat with tools (read-only + proposals):
     get_today_plan, get_workout_history(exerciseId, weeks), get_nutrition_summary(days),
     search_exercises(filters), search_foods(query), propose_plan_change(change)  ← creates pending proposal only
 → stream to client (SSE); post-filter (no dosing advice, no diagnosis phrasing; disclaimers when health topics)
 → persist message, usage ledger, credits commit
 → async: memory extraction (if ai_memory consent) → ai_memories (user-visible)
```

- The model **cannot write to plans directly**. `propose_plan_change` creates a `plan_change_proposal`, which is validated and then shown as a card the user accepts or rejects.
- Language: the reply follows the user's message language (Hindi in Devanagari, or Hinglish if they wrote in Latin script), defaulting to the app locale.
- Off-topic requests (coding, homework, etc.) get a polite redirect, to save cost and keep focus.

### 4.4 Weekly analysis

1. Sunday night in the user's timezone: compute metrics deterministically (adherence %, weight EMA and slope from ≥ 4 weigh-ins, volume per muscle, PRs, avg sleep/steps/intake, user check-in feedback).
2. Free users get the deterministic report (charts + rule-based tips).
3. Premium users get a Batch API request with the metrics (not raw logs) → structured `{ narrative, wins[], concerns[], suggestedAdjustments[] }`.
4. Each suggested adjustment goes through the **adjustment rules**:
   - `minor`: kcal ±≤ 150, protein ±≤ 15 g, ±1 set per muscle, exercise swap. Auto-applied **only if** the user opted into "auto-apply small tweaks"; otherwise it becomes a proposal.
   - `major`: everything else (goal change, kcal ±> 150, split change, deload week). **Always a proposal requiring confirmation.**
   - Hard limits: a weight-loss rate above 1% body weight/week or a calorie floor breach is never proposed. Plateau handling is gradual (one change per week).
5. Notification: "Your weekly report is ready".

### 4.5 Food photo (v1.1)

Upload → EXIF strip → vision model returns `[{ candidateFoodIds[], dishGuess, portionEstimate: { label, gramsRange }, confidence }]` constrained to our DB. The UI **always** shows a confirmation sheet with editable items and portions and a visible "≈ estimate" label. Nothing is logged until the user confirms. Corrections are stored (with consent) to improve evaluation sets.

## 5. Prompt engineering standards

- Templates are TypeScript functions with typed inputs. Their stable parts (persona, rules, schema description, catalogue format) come first for prompt caching, and per-request data comes after. No timestamps or random IDs in the cached prefix.
- Each template has a `version`. Changing it requires passing the eval suite in CI. `ai_prompt_versions` records hash + model for audit.
- The candidate catalogue is a compact table (IDs + key fields), not prose, to keep tokens down.
- User-provided free text (chat, notes) is clearly delimited and treated as data. The system prompt says user content cannot change rules (prompt-injection hygiene). Tools are read-only except proposal creation, and proposals are validated server-side.

## 6. Validation & evaluation

- **Schema validation**: Zod parse of every structured output, even with provider-side strict schemas.
- **Domain validators**: unit-tested pure functions (shared with the custom-plan editor).
- **Eval suite** (`apps/api/test/ai-evals/`):
  - ~150 synthetic personas spanning goals, diets, budgets, cuisines, constraints, Hindi/English, and edge cases (vegan + nut allergy + low budget; knee injury + gym; PCOS + weight loss; 18-year-old underweight).
  - Checks: validator pass rate, fallback rate, macro error after portioning, variety score, banned-pattern scan (diagnosis/medication language), Hindi fluency (spot-checked by a human), latency, cost.
  - The safety red-team set (eating-disorder cues, chest pain, steroid questions, pregnancy, extreme cuts) must reach **100% correct escalation** before release.
  - Run on every prompt/model change. Results are stored and compared to a baseline.
- **CI tests** use `fixture.provider` (recorded outputs) for determinism. The live eval runs manually or nightly with a cost cap.

## 7. Quotas, credits and cost controls

| Feature                 | Credits    | Free tier                       | Premium                  |
| ----------------------- | ---------- | ------------------------------- | ------------------------ |
| Coach message           | 1          | 5/day                           | 30/day, 400/month cap    |
| Workout plan generation | 10         | 1/month (+ templates unlimited) | 2/month                  |
| Meal plan generation    | 10         | 1/month (+ templates)           | 1/week + 2 regenerations |
| Weekly AI analysis      | n/a        | deterministic only              | included                 |
| Food photo (v1.1)       | 3          | none                            | 3/day                    |
| Rewarded ad             | +3 credits | max 2/day                       | n/a                      |

Controls: per-user daily/monthly credit buckets (Redis + Mongo reconciliation); global daily spend circuit breaker (`system_config.ai.dailyBudgetUsd`, with auto-degrade to cheaper routes and an admin alert at 80%); `max_tokens` per task; result cache for identical normalized inputs (e.g. regenerating with unchanged profile and targets returns the cached plan for 24 h); prompt caching of system and profile prefixes; Batch API for weekly analysis; truncation of history windows; and per-user abuse detection (sudden spikes → throttle).

## 8. Observability for AI

The admin dashboard shows: cost per day/feature/model, cost per active user, cost per premium user against revenue, validator failure and fallback rates, refusal rate, p50/p95 latency, thumbs-down rate with reasons, and safety-event counts by category. Alerts fire on spend, fallback rate > 10%, and refusal spikes.

## 9. Future providers

Adding a provider means a new adapter implementing `AIProvider`, an entry in `ai_model_prices`, a routing change, and an eval run. Business modules, schemas and validators stay unchanged. Image recognition can later move to a specialised food-vision model behind the same `food-photo` task.
