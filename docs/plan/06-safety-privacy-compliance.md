# 06 · Medical Safety, Security, Privacy & Compliance

> I'm not a lawyer, and nothing here is legal advice. The privacy notice, terms and health disclaimers I draft in Phase 2 are **starting templates** that must be reviewed by Indian counsel before launch. The medical safety rules should be reviewed by a physician or RD.

## 1. Medical safety

### 1.1 Positioning

NutriX is a **general fitness and wellness** product. Copy, store listing, prompts and UI never claim to diagnose, treat, cure or prevent any disease. A persistent disclaimer appears in onboarding, the health questionnaire, plan screens and the AI coach header. This also keeps NutriX clearly outside "medical device software" territory (CDSCO), which a lawyer should confirm.

### 1.2 Health screening (deterministic, `packages/fitness-engine/safety`)

The questionnaire is PAR-Q+-inspired readiness questions plus conditions, medications (category only, never doses), injuries and pregnancy status. The output is `riskLevel`, `constraintTags` and `requiresClearance`.

| Trigger (examples)                                                                 | Risk         | Effect                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Heart condition, chest pain on exertion, fainting, uncontrolled BP, recent surgery | **high**     | Requires clearance attestation; until then only low-intensity mobility/walking plans; no calorie deficit beyond mild; prominent "consult a doctor"                            |
| Pregnancy / postpartum < 6 months                                                  | **high**     | No weight-loss deficit; no AI-generated training plan; gentle guidance + "consult your obstetrician"; content restricted                                                      |
| Eating-disorder history                                                            | **high**     | No calorie numbers shown by default, no deficit targets, coach steers away from restriction talk, helpline resources                                                          |
| Type 1 diabetes or insulin use                                                     | **high**     | No deficit or fasting suggestions; hypoglycaemia caution; RD/doctor referral                                                                                                  |
| Type 2 diabetes / prediabetes, PCOS, thyroid, hypertension                         | **moderate** | General guidance only (balanced carbs, regular meals, fibre); no "treatment diet"; avoid Valsalva-heavy max efforts for hypertension; referral banner                         |
| Joint problems / injuries                                                          | **moderate** | `constraintTags` remove contraindicated exercises (e.g. knee → no jumping/deep loaded knee flexion; lower back → no heavy spinal loading; shoulder → no overhead/behind-neck) |
| BMI < 18.5 with weight-loss goal                                                   | blocked      | The goal can't be selected; we explain why and offer general fitness                                                                                                          |
| Target weight implying BMI < 18.5                                                  | blocked      | Target can't be saved                                                                                                                                                         |
| Age < 18                                                                           | blocked      | Signup refused                                                                                                                                                                |

### 1.3 Hard limits in the calculation engine

- Calorie floor: never below **max(BMR × 1.0, 1,200 kcal women / 1,500 kcal men; 1,350 unspecified)**.
- Deficit ≤ 20% of TDEE by default, ≤ 25% only for BMI ≥ 30. Planned loss ≤ 0.75 kg/week and ≤ 1% body weight/week.
- Surplus for gain: +250 to +500 kcal.
- Protein: 1.2–2.0 g/kg (target-weight-based for BMI ≥ 30), capped at 2.2 g/kg.
- Training volume caps by experience (e.g. beginner ≤ 10 hard sets/muscle/week). New users get a ramp-in week.
- BMI and waist-risk categories use **Asian/Indian cut-offs** (overweight ≥ 23, obese ≥ 25; waist risk ≥ 90 cm men / ≥ 80 cm women), always shown as indicators, never diagnoses.
- Supplements: only food-first advice. Basic mention of whey/creatine with "check with a doctor". Never PEDs, diuretics, fat burners or laxatives.

### 1.4 AI coach guardrails

- **Never** diagnose, interpret lab results as a diagnosis, adjust medication, advise stopping medication, or give disease-specific treatment diets.
- Red-flag escalation (deterministic + classifier): chest pain, breathlessness, fainting, severe injury → "stop and seek medical help / call 112". Self-harm or crisis → empathetic message + **Tele-MANAS 14416** / 112, with no coaching. Eating-disorder signals → supportive redirect + professional help. Questions from under-18s → refuse coaching and suggest guidance from a guardian or doctor.
- Outputs are scanned for prohibited phrases (dosing, "you have …", "cure"), which are blocked or rewritten.
- Every safety event is logged by category (no content). A clinician reviews aggregates monthly.

## 2. Security

| Area              | Control                                                                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Passwords         | argon2id, NIST 800-63B rules, breached-password check, lockout with backoff                                                                                                                   |
| Tokens            | Short-lived EdDSA JWT, rotating refresh tokens with reuse detection, secure storage (Keystore / httpOnly cookie)                                                                              |
| Admin             | Separate app and subdomain, TOTP 2FA mandatory, re-auth for destructive actions, IP allowlist option, least-privilege permissions, full audit log                                             |
| Input             | Zod validation on every endpoint, Mongoose `strictQuery`, `sanitizeFilter` against NoSQL operator injection, body size limits, allowlisted sort/filter fields                                 |
| Authorization     | Ownership enforced in the repository layer; IDOR tests per resource                                                                                                                           |
| Web               | Helmet, strict CSP (nonces), HSTS preload, SameSite cookies + CSRF token on BFF mutations, CORS allowlist, no `dangerouslySetInnerHTML` on user content (MDX for admin articles is sanitized) |
| Uploads           | Pre-signed, purpose-scoped, type/size limited, magic-byte verified, EXIF stripped, re-encoded, private buckets, signed GET URLs (5 min)                                                       |
| Secrets           | Never in repo (`.gitignore`, gitleaks in CI), Secrets Manager in prod, per-environment keys, rotation runbook. **Payment and AI keys exist only on the server.**                              |
| Webhooks          | Signature verified before parsing business logic; idempotent inbox; replay window checks                                                                                                      |
| Dependencies      | Renovate, `pnpm audit` / OSV-Scanner in CI, lockfile enforced, pinned base images, Trivy image scan                                                                                           |
| Mobile            | No secrets in bundle (only public IDs), certificate pinning considered after launch, Play Integrity API on purchase/credit claims, ProGuard/R8, `allowBackup=false` for sensitive storage     |
| Infra             | Cloudflare WAF + rate limits, private networking to DB (Atlas IP access list / private endpoint), least-privilege IAM, no SSH password auth, OS auto-updates                                  |
| Testing           | OWASP ZAP baseline scan in CI on staging; authz test matrix; dependency + secret scanning; pre-launch third-party pentest (recommended)                                                       |
| Incident response | Runbook; CERT-In reporting within 6 hours for notifiable incidents; DPDP breach notification to the Data Protection Board and affected users                                                  |

## 3. Privacy (DPDP Act 2023 + DPDP Rules 2025)

NutriX is a **Data Fiduciary**. The DPDP Rules were notified in November 2025 with phased commencement; most fiduciary obligations apply after the transition period (around 18 months). **We design for full compliance from launch** rather than retrofitting. Until DPDP fully applies, the IT Act's SPDI Rules (2011) also cover health information as sensitive personal data, and the same design meets both. Counsel should confirm current dates and obligations.

| Requirement                       | Implementation                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Notice                            | Clear, itemized privacy notice in English and Hindi listing data collected, purpose, how to withdraw consent, how to exercise rights, and how to complain to the Board. Shown before collection, versioned (`legal/:doc`).                                                                                         |
| Consent                           | Purpose-specific toggles (`consents` ledger): account/terms, health data processing, AI processing, AI memory, marketing push/email, personalised ads, analytics. Not bundled; withdrawal as easy as granting. Core service works without the optional ones.                                                       |
| Purpose limitation & minimisation | Only the fields in doc 03; health questionnaire optional (without it, users get conservative general plans); AI gets pseudonymous minimal context                                                                                                                                                                  |
| Rights                            | Access/export (`/privacy/export`, JSON + CSV + PDF summary), correction (profile editing), erasure (`/privacy/delete-account`, 30-day grace, then hard delete + crypto-shred), grievance redressal (in-app + email, named Grievance Officer, response SLA)                                                         |
| Retention                         | Doc 03 §13. Erase when the purpose ends; inactive accounts get a notice before deletion (policy TBD with counsel)                                                                                                                                                                                                  |
| Security safeguards               | §2 above (encryption, access control, logging, backups)                                                                                                                                                                                                                                                            |
| Breach                            | Detection + runbook; notify the Board and affected users per the Rules' timelines                                                                                                                                                                                                                                  |
| Processors                        | DPAs with Anthropic (AI), MongoDB Atlas, AWS, Cloudflare, Sentry, email provider, Razorpay, Google. Disclose **cross-border processing** (e.g. AI inference outside India) in the notice; DPDP allows transfers except to government-restricted countries. Use the providers' no-training/limited-retention terms. |
| Children                          | 18+ only; DOB gate; account terminated if under 18 is discovered                                                                                                                                                                                                                                                   |
| Logs                              | Security and access logs retained ≥ 1 year                                                                                                                                                                                                                                                                         |

## 4. Platform & payments policy

| Topic                                    | Approach                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Google Play digital subscriptions        | Premium bought in the Android app goes through **Google Play Billing** (15% service fee for subscriptions). India offers User Choice Billing (alternative billing alongside Play) through a Google programme; evaluate after launch with counsel, since it has its own fee and requirements.     |
| Linking out to web checkout from the app | Don't, unless Play policy for India explicitly allows it at the time. The web subscription is sold on the website, and entitlement syncs to the app.                                                                                                                                             |
| Play Health apps declaration             | Complete the Health apps declaration form; health-permission (Health Connect) justification; Data Safety section consistent with our privacy notice; health disclaimer in the listing.                                                                                                           |
| Play account deletion requirement        | In-app deletion + a public web URL for deletion requests (Play requirement).                                                                                                                                                                                                                     |
| Razorpay                                 | KYC'd business account; webhook secret and key secret only on the server; UPI Autopay mandates; refund flow via admin with audit.                                                                                                                                                                |
| GST & invoicing                          | GST registration; invoices for web sales (Razorpay invoices or our own numbering); Play handles its own tax collection for in-app sales. Confirm with a CA.                                                                                                                                      |
| AdMob / AdSense                          | Google UMP consent; non-personalised by default, personalised only with consent; **no health data in ad requests or as targeting signals**; no ads on the excluded screens; frequency caps; AdSense requires site approval and policy-compliant content (health content must be non-misleading). |
| SMS (v1.1)                               | TRAI DLT registration (entity, header, templates) before any OTP SMS.                                                                                                                                                                                                                            |

## 5. Legal documents to produce

Privacy Notice (en/hi), Terms of Service, Health & Safety Disclaimer, Subscription & Refund Terms, Cookie/Ads notice (web), Community/Acceptable Use (chat), Grievance Redressal page, Account-deletion page. Templates come in Phase 2, with final legal review before Phase 11 launch.
