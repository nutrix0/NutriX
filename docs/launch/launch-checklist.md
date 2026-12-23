# Launch checklist

These are the things only **you** (the owner) can do: accounts, money, legal, reviews and decisions. Engineering work is tracked in the repos.

- **Order:** roughly top to bottom; long lead-time items come first.
- **Notation:** ⏱ marks a typical lead time; 💰 marks a cost.

## 1. Decisions to make first

- [ ] **Business entity.** Decide whether NutriX runs as you personally or as a registered company or LLP. The choice drives:
  - the Play account type (organisation accounts skip the 14-day closed test; see [closed-testing-plan.md](closed-testing-plan.md));
  - GST registration;
  - Razorpay live KYC;
  - the name shown as developer and data fiduciary.
- [ ] **Hosting bundle.** Pick A, B or C from [hosting-cost-comparison.md](hosting-cost-comparison.md) after re-pricing it with India regions selected. 💰 Bundle B is about ₹12–16k a month plus GST. **Nothing paid is set up until you approve it.**
- [ ] **Public repos.** Both repos (nutrix0/NutriX and nutrix0/NutriX_Backend) are **public**. Decide whether they should become private before launch.
  - The secrets are not in them (gitleaks runs before every push).
  - But the safety rules, ad configuration, admin structure and business logic are visible to anyone.
- [ ] **AI on or off at launch.** It's off. Turning it on costs money; see `NutriX_Backend/docs/ai.md` and `docs/plan/09`. It also needs privacy-notice and Data Safety updates and an AI-provider data processing agreement. Recommendation: **launch without AI**, and decide after the closed test.
- [ ] **Brand domain.** Buy the domain (.in and/or .com) 💰 ₹900–1,500 a year at renewal. Point DNS at Cloudflare (free).

## 2. Accounts to open

| Account                                                                                                                        | Cost                             | Lead time                                  | Notes                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [ ] **D-U-N-S number** (only for an organisation Play account)                                                                 | Free                             | ⏱ up to 30 days                            | Apply directly with Dun & Bradstreet; don't pay a reseller                                                                                                                                 |
| [ ] **Google Play Console** developer account                                                                                  | 💰 $25 one-time                  | ⏱ ID verification takes days               | Use a Google account that isn't your personal Gmail if the business may change hands                                                                                                       |
| [ ] **Expo** account (EAS Build and Submit)                                                                                    | Free (15 Android builds a month) | Minutes                                    | Link the project with `eas init`; store the Android keystore with EAS (back it up as well)                                                                                                 |
| [ ] **AdMob** account, linked to the Play app                                                                                  | Free                             | ⏱ app review after the Play listing exists | Create banner unit ids. Set `ADMOB_ANDROID_APP_ID` (app build) and the unit ids (backend env). Ads earn nothing until AdMob approves the app                                               |
| [ ] **Google Cloud project + service account** for the Play Developer API (purchase verification) and a Pub/Sub topic for RTDN | Free at this volume              | Hours                                      | Grant the service account "View financial data" and "Manage orders" in Play Console. Put the JSON key in the server's secret store, **never in git**. See `NutriX_Backend/docs/billing.md` |
| [ ] **Google OAuth client ids** (Android + Web), only if you want "Sign in with Google"                                        | Free                             | Hours                                      | Today the button stays hidden until `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is set                                                                                                              |
| [ ] **Razorpay live mode** (web subscriptions)                                                                                 | ~2% per payment                  | ⏱ KYC: days to weeks                       | Needs business KYC, bank account and (usually) GSTIN. Create live plans (₹29 a month, ₹249 a year) and a live webhook. **Test keys stay in dev only**                                      |
| [ ] **Transactional email** (SES, ZeptoMail, Brevo or Resend)                                                                  | Free–💰 low                      | ⏱ SES sandbox exit ~1 day                  | Verify the domain with SPF, DKIM and DMARC. Set `SMTP_URL`                                                                                                                                 |
| [ ] **Hosting accounts** for the chosen bundle                                                                                 | 💰 per bundle                    | Hours                                      | Turn on billing alerts on each                                                                                                                                                             |
| [ ] **Sentry** (optional, free)                                                                                                | Free                             | Minutes                                    | If added to the app or server, update the privacy notice and Data Safety first                                                                                                             |
| [ ] **UptimeRobot** (free)                                                                                                     | Free                             | Minutes                                    | Monitor `/healthz`, `/readyz`, the website and admin                                                                                                                                       |

## 3. Legal and compliance (with counsel)

- [ ] **Rewrite the privacy notice** before publishing it as in force. The current version is `2026-12-22-draft`. Add:
  - ads (AdMob, non-personalised; the Google SDK's data);
  - payments (Google Play Billing; Razorpay on the web);
  - push tokens (Expo);
  - body measurements, sleep and steps;
  - support tickets and feedback;
  - on-device-only progress photos;
  - the 30-day deletion grace;
  - what's kept after deletion (payments for tax, proof-of-erasure hashes, redacted audit entries, backups);
  - the list of **processors** and where each is hosted.

  Also:
  - Data Safety answers must match the notice; see [play-data-safety.md](play-data-safety.md).
  - Publish the new version through the CMS legal-document flow (needs four-eyes review).

- [ ] **Grievance Officer** (DPDP and IT Rules). Choose the name, email and address, then add them to the notice and the website.
- [ ] **Support email**, e.g. a support@ address on your domain. Use it in the Play listing, AdMob, Razorpay and the notice.
- [ ] **Terms of service** and the **health disclaimer**: legal review, then publish as in force.
- [ ] **Hindi versions** of the privacy notice, terms and disclaimer. Today Hindi falls back to English; counsel should decide whether a Hindi legal text is required or just expected.
- [ ] **Retention periods** to confirm. The current values are placeholders:
  - payment records 8 years;
  - proof-of-erasure records indefinitely;
  - audit log retention;
  - support ticket retention.
- [ ] **GST registration (GSTIN)** with a CA. You need it for Razorpay live mode and GST invoices, and for claiming input credit on cloud bills. Also confirm how GST applies to Play payouts and how invoices are numbered.
- [ ] **Payments wording in the app.** For a web-subscribed user the app says "Manage this subscription on the NutriX website". Confirm that's fine under Play's current India billing policy.
- [ ] **Data processing agreements** with each hosting, email, push and monitoring provider.

## 4. Expert reviews (content)

- [ ] **Registered dietitian.** Review:
  - the food library (252 foods, USDA-sourced, with quality grades);
  - the 187 recipes and their portions;
  - the sodium and protein rules, and the meal-plan sweep results in `NutriX_Backend/docs/nutrition.md`.

  Also review the Jain, vegan, allergy and **halal / no-beef** filters, and how the diet-preference labels are worded.

- [ ] **Certified trainer.** Review:
  - the exercise library: form cues, contraindications and substitutions;
  - the week-1 ramp-in;
  - progression and deload rules (`docs/fitness-engine.md`, `docs/workouts.md`).
- [ ] **Clinician.** Sign off the safety rules in `NutriX_Backend/docs/safety-rules.md`: the conditions, medications, pregnancy, red-flag symptoms, and the "see a doctor" copy. **Required before launch**, because the app's safety behaviour depends on it.
- [ ] **Native Hindi reviewer.** Check the app strings, plan text, store listing (in [play-store-listing.md](play-store-listing.md)) and email templates.
- [ ] **Licensed exercise media.** The app has no exercise photos or videos yet (text cues only). License or commission images or animations, and check that each licence allows commercial app use.

## 5. Security tasks for you

- [ ] **Rotate the MongoDB password.** The current dev user was shared in chat and has `atlasAdmin`.
  1. Create a **separate Atlas project** for production.
  2. Give it a **least-privilege** database user (`readWrite` on the app database only).
  3. Change the dev user's password, and update the gitignored `.env` files yourself.
- [ ] Turn on **Atlas IP allow-listing** (the production server's addresses only), and **continuous backup + PITR** on the production cluster.
- [ ] **Generate fresh production secrets** on the server, **not** copied from dev:
  - the JWT signing key;
  - the field-encryption master key;
  - the webhook secrets (Razorpay, CMS revalidate);
  - the IP-hash pepper.

  Keep them in the host's secret store. **Back up the field-encryption master key offline**: losing it makes every health answer unreadable.

- [ ] **Create the production super-admin** with `scripts/admin-create.ts` (see `NutriX_Backend/docs/admin.md`). Enrol TOTP on your own phone, and save the recovery codes offline.
- [ ] **Turn on 2FA** for every account in §2 (Google, Expo, GitHub, hosting, Razorpay, Atlas).

## 6. Store submission

- [ ] Fill in the placeholders in [play-store-listing.md](play-store-listing.md) (`[SUPPORT_EMAIL]`, `[WEBSITE]`, `[PRIVACY_URL]`), and have the Hindi reviewed.
- [ ] Make the **graphics**: icon 512 px, feature graphic 1024×500, and 4–8 screenshots from a release build with a demo account.
- [ ] Complete **App content** using [play-declarations.md](play-declarations.md) and [play-data-safety.md](play-data-safety.md).
- [ ] Create the **subscription** `nutrix_premium` with base plans monthly (₹29) and yearly (₹249). Add **license testers**.
- [ ] Set the **production env**: `EXPO_PUBLIC_API_URL` (https), the real AdMob ids, Google client ids (if used), and the backend Play service-account credentials.
- [ ] Build the release AAB (`eas build -p android --profile production`). **Check the merged manifest** for unwanted permissions (see play-declarations.md §14).
- [ ] Run the **internal** and **closed testing** tracks per [closed-testing-plan.md](closed-testing-plan.md). Recruit **20+** testers **now**, because recruiting is the slow part.
- [ ] Do a staged **production rollout**: 10%, 25%, 50%, then 100%, with the gates in the plan.

## 7. Go-live day

- [ ] Backend deployed with migrations applied (`npm run migrate:up`) and content imported. `/readyz` is green.
- [ ] Website and admin deployed. `/delete-account` works from a phone without the app.
- [ ] **Restore drill** done on the production database (restore to a scratch cluster and check one user's data). Write down how long it took.
- [ ] Uptime monitors and billing alerts set. Know who gets paged.
- [ ] Support inbox monitored daily. Admin Support queue has an owner.
- [ ] Razorpay live webhook and Play RTDN both confirmed with a real ₹29 purchase and a refund.
