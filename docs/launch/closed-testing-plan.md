# Closed testing and rollout plan

## The rule

> Developers with **personal** accounts created after **13 November 2023** must run a **closed test** with **at least 12 testers** who have been **opted in continuously for at least 14 days** before they can apply for production access.

Source: [Play Console Help: App testing requirements for new personal developer accounts (answer 14151465)](https://support.google.com/googleplay/android-developer/answer/14151465), retrieved 2026-12-23. Third-party guides from 2026 report that the rule is unchanged:

- [testerscommunity.com](https://www.testerscommunity.com/blog/google-play-closed-testing-requirements-2026)
- [ontest.app](https://ontest.app/blog/google-play-12-testers-14-days-requirement-explained)

Read the Google page on the day you create the account; the numbers have changed before (it used to be 20 testers).

What this means for NutriX:

| Account type                   | Closed test required?                                                                                                       | What you need                                                                                                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Personal** developer account | **Yes**: 12+ testers × 14 continuous days, then an application for production access (Google asks questions about the test) | Government ID verification. $25 one-time fee                                                                                                                                                                         |
| **Organisation** account       | No (per Google's page, the requirement is for new personal accounts)                                                        | A **D-U-N-S number**, free from Dun & Bradstreet, can take up to 30 days ([Play help 13628312](https://support.google.com/googleplay/android-developer/answer/13628312)). Also a registered business and the $25 fee |

**Recommendation.** If NutriX will be run by a registered business, you'll also want one for GST, Razorpay live KYC and the Grievance Officer. In that case, open an **organisation** account. It avoids the 14-day gate and puts the developer name on the store listing as the company, which reads better for a health app. Apply for the D-U-N-S number now, because it takes up to a month.

Still run a closed test either way: it's the cheapest way to catch crashes on low-end Android phones.

Notes on the clock:

- A tester who opts out and back in restarts **their own** 14 days.
- If fewer than 12 testers stay opted in, guides disagree on whether the clock pauses or resets. **Recruit 20+** so a few dropping out doesn't matter.
- Testers must opt in from the Play link **and** install the app. Opting in alone isn't enough for a useful test.

## Tracks and timeline

```
Internal testing  →  Closed testing (≥14 days)  →  Production access application  →  Production, staged 10% → 25% → 50% → 100%
   (team, 1–3 days)    (20+ testers)                 (personal accounts only)           (7–14 days)
```

| Stage                      | Who                                             | Build                                                                                                  | Length                                   | Exit criteria                                                                                                                                      |
| -------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Internal testing**       | You plus 2–5 people (up to 100 allowed)         | EAS `production` profile AAB, **test** AdMob ids, Play Billing products created, license testers added | 1–3 days                                 | Installs from Play. Sign-up → onboarding → plan → workout → log → subscribe (license tester) → cancel → delete account all work on 2+ real devices |
| **Closed testing**         | 20–30 testers (target 12 opted in at all times) | Same AAB, updated as bugs are fixed (each update keeps the testers)                                    | **≥ 14 days** continuous                 | The crash, ANR and quality thresholds below hold for the final 7 days. No open P0/P1 bugs. Data Safety, declarations and listing approved          |
| **Production application** | Personal accounts only                          |                                                                                                        | Google reviews in days, sometimes longer | Approved                                                                                                                                           |
| **Production, staged**     | 10% of new installs                             | Release AAB with **real** AdMob ids and prod API                                                       | 3–4 days per step                        | See "Rollout gates"                                                                                                                                |

## Recruiting testers

Aim for **20–30** people who match the audience:

- adults in India;
- a mix of Android versions, with at least **3 low-end phones** (2–3 GB RAM, Android 10–12);
- at least **5 Hindi-first** users;
- at least **5 who'd use it at a gym** and 5 at home;
- vegetarian and Jain users for the diet side.

Where to find them:

- friends, family and colleagues; local gym members (ask a trainer);
- college fitness clubs;
- WhatsApp or Telegram fitness groups, with permission.

Avoid paid "tester farms": they opt in without using the app, Google may judge the test low quality, and you learn nothing.

What to give testers:

- a **Google Group** as the tester list, so people can join by themselves;
- the opt-in link;
- a one-page "what to try" sheet in English and Hindi, based on the scenarios below;
- a short feedback form.

Ask for 15 minutes a day for the first 3 days, then normal use.

**Licence testers.** Add 3–5 testers as **license testers** in Play Console so they can buy Premium with test cards without being charged. Everyone else stays free tier, to test ads.

## Feedback loop

| Channel                                                         | Use                                                                         |
| --------------------------------------------------------------- | --------------------------------------------------------------------------- |
| In-app **Help & feedback** (support tickets plus ★ rating)      | Primary: tickets land in the admin dashboard's Support queue, already built |
| Play Console → Testing feedback (private feedback from testers) | Secondary                                                                   |
| A WhatsApp group with the testers                               | Quick questions; screenshots of problems                                    |
| Weekly 15-minute call with 3–5 testers                          | Ask what confused them; watch someone use the app                           |

Triage every day during the closed test:

- **P0:** crash, data loss, can't sign in, wrong safety behaviour. Fix within 24 h.
- **P1:** a broken flow. Fix this week.
- **P2:** polish. Backlog.

Ship a fixed build to the closed track at least twice during the 14 days.

## Scenarios for testers ("what to try" sheet)

1. Sign up, finish onboarding, and answer the health questions (or skip them).
2. Do one workout with the phone in **airplane mode**, then reconnect and check that it synced.
3. Log breakfast and lunch from the meal plan; swap one dish; quick-add water.
4. Log weight on 3 different days and look at the Progress chart.
5. Switch to Hindi and back.
6. Turn on one reminder, and check that it arrives at the set time and not in quiet hours.
7. License testers only: buy Premium, check the ads disappear, cancel in Play, and check the status.
8. Send feedback or a support ticket.
9. (A few testers, at the end) delete the account and confirm the confirmation email.

## What to watch (Play Console → Android vitals, plus the admin dashboard)

| Metric                                       | Gate                                                              | Why                                                                                                                                            |
| -------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Crash-free sessions**                      | **≥ 99.5%** (roadmap exit criterion)                              | Play's "bad behaviour" threshold for user-perceived crash rate is about 1.09% of daily users overall (8% per device model). Stay well under it |
| **User-perceived ANR rate**                  | **< 0.47%** overall (Play's bad-behaviour threshold)              | Watch low-end devices especially: charts, workout timer                                                                                        |
| Cold start time                              | < 3 s on a 3 GB device                                            | Startup work was trimmed in Phase 8                                                                                                            |
| Sync failures                                | No growing backlog: queued outbox items should drain on reconnect | Admin → Support, and backend logs                                                                                                              |
| Sign-up → onboarding complete                | > 70% of testers                                                  | Overview funnel in the admin dashboard (nightly)                                                                                               |
| Support tickets                              | Read every one                                                    |                                                                                                                                                |
| Premium purchase or cancel (license testers) | 100% success                                                      | Billing state machine; check the admin Subscriptions page                                                                                      |
| API error rate / p95 latency                 | < 1% 5xx; p95 < 500 ms for reads                                  | Backend monitoring (see the B11 performance doc)                                                                                               |

The 1.09% / 8% / 0.47% thresholds are Android vitals' published "bad behaviour" thresholds as known at the time of writing; they were **not re-verified this session**. ⚠️ Check the current values in Play Console → Android vitals → Overview when the account exists; they're shown there.

## Rollout gates (production)

| Step | Advance when                                                | Halt and fix when                                                 |
| ---- | ----------------------------------------------------------- | ----------------------------------------------------------------- |
| 10%  | 3+ days at crash-free ≥ 99.5%, ANR < 0.47%, no P0 tickets   | Crash-free < 99.5%, any data-loss or safety bug, payment failures |
| 25%  | Same, 3+ days                                               | Same                                                              |
| 50%  | Same, 3+ days, and the backend is stable at the higher load | Same, or the API p95 grows past its target                        |
| 100% | Same                                                        |                                                                   |

**Halt the rollout** in Play Console (Production → Manage release → Halt) if a gate fails. Users already updated keep that version, so a fix needs a **new build with a higher version code**, because Play can't roll back an installed version. The backend must stay compatible with the previous app version during the rollout. Keep API changes additive; the OpenAPI types are shared.
