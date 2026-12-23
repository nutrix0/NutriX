# 09 · Technical Risks, Infrastructure Costs & Unit Economics

> All prices are **approximate list prices at the time of writing**, used for planning only. Check them before purchase. Exchange-rate assumption: **₹88 = $1**. GST is not included unless stated.

## 1. Top risks

| #   | Risk                                                                                                                   | Likelihood | Impact    | Mitigation                                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ---------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **AI cost outgrows revenue** (₹29 premium leaves ~₹6/user/month for AI)                                                | High       | High      | Haiku-first routing for all tiers, credits/quotas, prompt caching, Batch API, deterministic features, daily budget circuit breaker, per-user cost dashboard (doc 05 §7). Measure in beta before fixing prices.          |
| R2  | **AI gives wrong nutrition numbers or unsafe advice**                                                                  | Medium     | Very high | AI never produces trusted numbers; deterministic engine + validators; safety pre-screen; red-team eval gating; disclaimers; clinician review of rules                                                                   |
| R3  | **Indian food data quality and licensing** (IFCT 2017 / INDB / others have their own terms; recipes vary by household) | High       | High      | Clear source + grade per item; licensing confirmed before import (contact NIN-ICMR for IFCT commercial use); RD review; uncertainty shown; user corrections; start with ~1,000 well-curated items, not 20,000 poor ones |
| R4  | **Exercise media rights**                                                                                              | Medium     | Medium    | License a commercial set or commission our own; store the license per asset (`media.license`)                                                                                                                           |
| R5  | **Play Store review** (health claims, Data Safety mismatch, Health Connect permissions, billing policy)                | Medium     | High      | Conservative copy, accurate Data Safety, Health apps declaration, Play Billing for in-app digital goods, closed testing first                                                                                           |
| R6  | **Subscription state bugs** (missed RTDN, out-of-order events, double entitlements)                                    | Medium     | High      | Treat notifications as hints and re-fetch state; idempotent inbox; nightly reconciliation job; state machine tests                                                                                                      |
| R7  | **Offline sync conflicts / data loss**                                                                                 | Medium     | High      | Client ULIDs, idempotent upserts, append-only sets, local DB durability tests, sync telemetry                                                                                                                           |
| R8  | **Hindi quality** (AI and UI)                                                                                          | Medium     | Medium    | Native reviewers; Hindi eval set; bilingual DB names so the AI doesn't translate food names                                                                                                                             |
| R9  | **Low ad revenue in India** (low eCPM)                                                                                 | High       | Medium    | Don't depend on ads; premium conversion is the main revenue; rewarded ads only where they cover their AI cost                                                                                                           |
| R10 | **Name/trademark conflict ("NutriX")**                                                                                 | Unknown    | High      | Trademark + Play search before branding spend (Q1)                                                                                                                                                                      |
| R11 | **Regulatory change** (DPDP Rules phase-in, possible health-app rules)                                                 | Medium     | Medium    | Consent ledger, minimisation, deletion and export built in from day one; counsel review before launch                                                                                                                   |
| R12 | **Expo native module compatibility** (Play Billing, Health Connect, AdMob on the current Expo SDK)                     | Medium     | Medium    | Dev builds from Phase 1; spike each native module early; keep them behind interfaces                                                                                                                                    |
| R13 | **Scope creep** (the brief is very broad)                                                                              | High       | High      | MVP / v1.1 / Future split (doc 01 §3); feature flags; phase exit criteria                                                                                                                                               |
| R14 | **Credential exposure**: the MongoDB password was shared in chat                                                       | Happened   | Medium    | **Rotate the Atlas DB user password**, restrict the Atlas IP access list, use separate DB users per environment (dev/staging/prod) with least privilege                                                                 |
| R15 | **Current Atlas cluster tier** may be free/shared (M0): no backups or PITR, connection limits                          | Likely     | Medium    | Fine for development; production needs a dedicated cluster (M10+) in `ap-south-1` with continuous backup                                                                                                                |
| R16 | Single-region outage                                                                                                   | Low        | High      | Atlas multi-AZ by default; documented restore; multi-region later if the business needs it                                                                                                                              |

## 2. AI cost model

### 2.1 Per-call estimates

List prices per million tokens (input / output): **Opus 5.5 $4 / $20 · Sonnet 5.5 $2 / $10 · Haiku 5.5 $0.10 / $0.50**. Cache reads ≈ 5% of input price; Batch API ≈ 50% off. Output estimates include some reasoning tokens.

| Call                    | Model      | Input tokens (cached / fresh) | Output tokens | ≈ Cost (USD) | ≈ ₹   |
| ----------------------- | ---------- | ----------------------------- | ------------- | ------------ | ----- |
| Weekly meal plan        | Opus 5.5   | 2k / 6k                       | 5.5k          | $0.135       | ₹11.9 |
| Weekly meal plan        | Sonnet 5.5 | 2k / 6k                       | 5.5k          | $0.068       | ₹6.0  |
| Weekly meal plan        | Haiku 5.5  | 2k / 6k                       | 5.5k          | $0.004       | ₹0.3  |
| Workout plan            | Opus 5.5   | 2k / 3k                       | 4k            | $0.093       | ₹8.2  |
| Coach message           | Sonnet 5.5 | 3.5k / 1.5k                   | 500           | $0.0085      | ₹0.75 |
| Coach message           | Haiku 5.5  | 3.5k / 1.5k                   | 500           | $0.0004      | ₹0.04 |
| Safety triage           | Haiku 5.5  | 1k                            | 50            | $0.0001      | ₹0.01 |
| Weekly analysis (batch) | Sonnet 5.5 | 4k                            | 1.2k          | $0.010       | ₹0.9  |
| Food photo (v1.1)       | Sonnet 5.5 | 3.6k (incl. image)            | 600           | $0.013       | ₹1.1  |

### 2.2 Implication: at ₹29/month, Haiku 5.5 is the default model for every tier

**Pricing decision (2026-12-22): Premium ₹29/month.** I propose **₹249/year** (≈ 28% off) alongside it. At this price, the Opus and Sonnet costs in §2.1 don't fit, so routing (doc 05 §3) becomes:

- **Every tier**: chat, plan generation, weekly analysis and memory extraction on **Claude Haiku 5.5**, behind the same validators and safety eval. Validators and deterministic portion fitting carry the numerical and safety load, so the model mainly has to choose sensible IDs and write clear text.
- **Escalation only**: a plan that fails validation after Haiku's repair round is retried **once** on Sonnet 5.5. That should be rare, and it's tracked as a cost metric. If that also fails, the deterministic template plan is used.
- **Food photo (v1.1)**: Haiku 5.5 vision if it passes the photo eval; otherwise Sonnet 5.5 with a low daily cap.
- Opus 5.5 is not used in user-facing routes at this price.

**Main risk:** if Haiku 5.5 fails the plan-quality or Hindi evals in Phase 6, ₹29 isn't sustainable with a stronger model. The choices would then be (a) a higher price, (b) a ₹29 "Plus" tier plus a higher "Pro" tier with Sonnet, or (c) fewer AI generations, with more deterministic template plans. That decision gets made with eval data in Phase 6.

**Also check:** that ₹29 is within Google Play's allowed price range for India subscriptions, in the Play Console when the products are created.

### 2.3 Per-user monthly AI cost (Haiku-first routing)

| Profile                                                             | Assumed usage / month                                                     | ≈ AI cost                        |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------- |
| Free, typical                                                       | 12 chat msgs, 1 plan                                                      | ~$0.01 (₹0.9)                    |
| Onboarding (one-time, per new user)                                 | 1 meal + 1 workout plan                                                   | ~$0.01 (₹0.9)                    |
| Premium, typical                                                    | 60 chat msgs, 4 meal plans + 1 workout plan, 4 weekly analyses, 20 photos | ~$0.055 (₹4.8)                   |
| Premium, typical incl. occasional Sonnet escalation (≈10% of plans) | same                                                                      | ~$0.07 (₹6)                      |
| Premium, heavy (at caps)                                            | 400 msgs, 6 meal + 2 workout plans, 90 photos                             | ~$0.25 (₹22) — caps are required |

### 2.4 Premium unit economics (per subscriber per month)

|                                    | Monthly via Play  | Monthly via web         | Yearly via Play (per month) |
| ---------------------------------- | ----------------- | ----------------------- | --------------------------- |
| List price (incl. GST)             | ₹29               | ₹29                     | ₹249 / 12 = ₹20.75          |
| After GST (18%)                    | ₹24.6             | ₹24.6                   | ₹17.6                       |
| Store / gateway fee                | −15% Play → ₹20.9 | −~2.4% Razorpay → ₹24.0 | −15% → ₹15.0                |
| AI (typical, Haiku-first)          | −₹6               | −₹6                     | −₹6                         |
| **Contribution before infra/team** | **≈ ₹15**         | **≈ ₹18**               | **≈ ₹9**                    |

**Takeaways**

1. ₹29 works **only** with Haiku-first routing, strict caps (premium: 30 chat msgs/day, 400/month) and deterministic features doing most of the work. **Target: AI ≤ 30% of net revenue per paying user (≈ ₹6)**, shown on the admin dashboard and enforced by the daily budget breaker.
2. A low price should raise conversion (likely > 5%), but revenue per user is small, so **ads on the free tier and volume matter much more**. Infrastructure must stay lean (the launch configuration in §3).
3. Hosting and team costs are covered only at scale: at ₹15/subscriber contribution, ₹30k/month of infrastructure needs ~2,000 paying subscribers. Track this break-even in beta.
4. Razorpay UPI Autopay mandates for very small amounts are fine, but a payment failure on a ₹29 charge costs more in support than it earns. Prefer yearly on web (₹249) and offer monthly mainly through Play.

## 3. Infrastructure cost (monthly, excluding AI)

| Item                              | Development / staging                                                      | Launch (≤ 10k MAU)                           | Growth (~100k MAU, ~15k DAU)              |
| --------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------- |
| MongoDB Atlas                     | Existing cluster (likely free tier) for dev; M10 staging optional ($60–80) | M10 prod, `ap-south-1`, backups: **$70–100** | M30 + backup: **$450–600**                |
| Compute (API, worker, web, admin) | Local Docker                                                               | 2 × t4g.medium (Mumbai) + disks: **$60–75**  | ECS Fargate / 4–6 instances: **$250–450** |
| Redis                             | Local                                                                      | ElastiCache micro or Upstash: **$10–20**     | **$50–100**                               |
| Object storage + CDN (R2/S3)      | ~$0                                                                        | **$5–15**                                    | **$50–120**                               |
| Cloudflare (DNS, CDN, WAF)        | Free                                                                       | Free–Pro **$0–25**                           | Pro/Business **$25–250**                  |
| Sentry (errors)                   | Free dev tier                                                              | Team **~$26**                                | Business **$80–200**                      |
| Logs / uptime                     | Free tiers                                                                 | **$0–30**                                    | **$80–150**                               |
| Email (transactional)             | Free tier                                                                  | **$0–20**                                    | **$30–80**                                |
| Expo EAS (builds/updates)         | Free tier                                                                  | Free–Starter **$0–19**                       | Production **~$99+**                      |
| GitHub                            | Free                                                                       | **$0–20**                                    | **$20–50**                                |
| **Total infra**                   | **~$0–80**                                                                 | **≈ $190–350 (₹17k–31k)**                    | **≈ $1,100–2,100 (₹1–1.85L)**             |

**AI spend at those stages** (from §2, Haiku-first routing):

- Launch, 5k MAU (~400 premium at ~8% conversion) + ~2k new signups/month: **≈ $100–150/month**.
- Growth, 100k MAU (~8k premium) + ~20k new signups/month: **≈ $1,700–2,500/month**.

## 4. One-time and periodic external costs

| Item                                      | Approximate cost                                                 | Notes                               |
| ----------------------------------------- | ---------------------------------------------------------------- | ----------------------------------- |
| Google Play developer account             | $25 one-time                                                     |                                     |
| Trademark filing (per class, govt fee)    | ₹4,500 (individual/startup) – ₹9,000 + attorney fees             | Classes 9, 41, 44 likely            |
| Domain(s)                                 | ₹1,000–3,000 / year each                                         |                                     |
| Exercise media                            | $500–3,000 license, **or** ₹2–5L to commission                   | Decision Q7                         |
| Food database curation                    | RD contract ₹1–3L + data entry; licensing fees TBD (IFCT/others) |                                     |
| Legal: privacy notice, terms, DPDP review | ₹50k–2L                                                          |                                     |
| Security pentest (pre-launch)             | ₹1–3L                                                            | Recommended                         |
| SMS OTP (v1.1)                            | ~₹0.15–0.25 per SMS + DLT registration (~₹5,900/yr)              |                                     |
| Razorpay                                  | ~2% per transaction (+ GST on fee); higher for some methods      | No setup fee on standard plan       |
| Google Play service fee                   | 15% on subscriptions                                             |                                     |
| AdMob / AdSense                           | Free (revenue share to Google)                                   | AdSense requires approval           |
| Anthropic API                             | Pay-as-you-go (see §2)                                           | Set org spend limits in the Console |

## 5. Paid services that need your approval before integration

Following the brief's instruction, these will not be integrated without an explicit go-ahead, and each will get a short cost note at that point: Anthropic API (Phase 6), Atlas production tier (Phase 11), AWS/compute (Phase 1 staging, Phase 11 prod), Sentry paid tier, an email provider, Expo EAS paid tier, Razorpay (Phase 9), SMS provider (v1.1), licensed exercise media (Phase 4), pentest (Phase 11).
