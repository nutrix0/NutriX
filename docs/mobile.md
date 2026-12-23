# NutriX Android app: how it is built

The app is Expo (React Native, TypeScript) with Expo Router. The same code also runs on the web, for
development and testing in a browser. The production website is a separate Next.js app (Phase 8).

## Layout

```
apps/mobile/src/
  app/                    routes (Expo Router, file-based)
    _layout.tsx           providers + sign-in gate
    (auth)/               welcome, sign in, register, password reset
    (onboarding)/         profile steps → health screening → targets
    (app)/(tabs)/         Today · Workouts · Diet · Progress · Profile
    (app)/…               pushed screens: workout session, plan, exercise, diet, coach, progress logs,
                          reports, badges, notifications, targets, health, settings
  features/<area>/        screen logic, forms, hooks, pure helpers (+ __tests__)
  components/ui/          design-system components (Text, Button, TextField, Chips, Stepper, Toggle, Card, …)
  components/charts/      SVG charts (weight trend, daily bars, activity heatmap) + pure geometry
  api/                    API client instance, token store, React Query client + keys
  auth/                   AuthProvider (session restore, sign in/out)
  i18n/                   i18next setup + en/hi JSON per feature
  theme/                  tokens (colour, spacing, type) + light/dark provider
  lib/                    config, storage, secure storage, ULID, dates
packages/api/             typed API client generated from the backend's OpenAPI document
```

## Navigation gate

The root layout reads the auth state and shows exactly one group:

- **signed out** → `(auth)`;
- **signed in, onboarding not finished** → `(onboarding)`;
- **onboarded** → `(app)`.

The gate uses `Stack.Protected`, so a screen cannot be deep-linked past it. Signing in or
finishing onboarding only updates the auth state, and the gate moves the user to the right group.

## API and sessions

- `@nutrix/api` wraps `openapi-fetch` with types generated from `packages/api/openapi.json`.
  - Run `npm run api:sync` after a backend change. It copies the contract from a sibling
    `NutriX_Backend` checkout, or downloads it from GitHub.
  - CI fails if the generated types don't match the contract.
- Every response with status 400 or above throws an `ApiError`. It carries the server's problem
  details (`code`, `fieldErrors()`). A network failure is status 0 with code `NETWORK_ERROR`.
  `isRetryable()` is true for offline, 429 and 5xx responses.
- **Tokens**:
  - The access token lives in memory only. The rotating refresh token is in `expo-secure-store`,
    which is backed by the Android Keystore and set to this device only.
  - A `401 TOKEN_EXPIRED` triggers one shared refresh (concurrent requests wait for it), then the
    request is retried once.
  - If the refresh is rejected, the client signs out.
  - **Opening offline**: the last account loaded is kept (`nutrix.me`). If the server can't be reached at start
    but a refresh token is stored, the app opens signed in with that account, works from its offline caches and
    retries the refresh every 20 s. A rejected refresh still signs out.
- **Headers**: `Accept-Language` follows the app language, so server text (validation messages,
  plan notes, exercise names) comes back in Hindi or English.

## Offline workouts

Workouts are logged without a connection. See [backend docs/workouts.md](https://github.com/nutrix0/NutriX_Backend/blob/main/docs/workouts.md) for the protocol.

- **Session state**: the live session is saved to device storage on every change, so killing the
  app never loses sets. The Today screen offers to resume it.
- **Outbox**: a finished session goes into the outbox, keyed by a ULID `clientId`.
- **Upload**: the outbox uploads in batches. Each batch has an `Idempotency-Key` that is stored
  with the batch, so a retry after a crash reuses the same key.
  - Uploads are attempted on start, on return to the foreground, after a session finishes, and
    every 60 seconds while anything is pending.
  - Results:
    - `created`, `updated` and `unchanged` clear the item;
    - `stale` clears it and tells the user that another device's edit won;
    - `rejected` keeps the item, with the server's errors visible.
- **Cached workout**: today's workout is cached, so a cold start without a connection still opens it.

## Progress, reports and notifications

- **Progress tab**: one week or month at a time from `GET /v1/progress/summary` (back/forward through past
  periods). Cards: what stands out (server-written insights), weight trend, food, water, workouts, sleep and
  steps, activity heatmap and badges. When calorie numbers are hidden for a user the server sends `null`, and
  the food card shows protein only.
- **Charts** (`src/components/charts`, `react-native-svg`):
  - weight: weigh-ins as orange dots, the smoothed trend as a blue line, and its likely range as a blue wash;
  - daily bars: one blue column per day from a zero baseline, with a dashed target line or a shaded target range;
  - activity heatmap: a Monday-first calendar with one blue step per level.
    The blue/orange pair is checked for colour-blind readers in both themes, and the dark steps were picked
    separately rather than flipped. `contrast.test.ts` asserts the chart colours and the heatmap's day numbers.
    Touch, drag or hover reads one day in the line above the chart, and every chart has a "Show as table" view and
    a screen-reader summary. Axis and label text uses text colours, never the series colours.
- **Logging weight, measurements, sleep and steps** works offline through a third outbox
  (`features/progress/outbox.ts`, `POST /v1/progress/sync`). It uses the same protocol as the workout and food
  outboxes: an Idempotency-Key kept with the batch, tombstones for deletes, and per-entry results. Steps are one
  row per day. Badges earned by an upload are kept until the celebration dialog has been shown.
- **Progress photos** stay on the phone. They are copied into the app's private documents folder
  (`expo-file-system`), listed in local storage per account, never uploaded, and not offered on the web.
- **Reports**: weekly reports are prepared by the server every Monday. CSV (last 90 days) and PDF (this week or
  month) exports are downloaded with the signed-in client. On Android they open the share sheet; on the web they
  download.
- **Notifications**:
  - The inbox is `GET /v1/notifications`, and the Today screen has a bell with the unread count.
  - Preferences set per category whether to show it in the app, whether to push it, and the reminder time, plus
    quiet hours. Reminders are off by default.
  - The phone asks for notification permission and registers its Expo push token only when the user turns push on
    for a category, and it removes the token when the last one is turned off or on sign-out.
  - Tapping a push opens its screen (`nutrix://…` links map to routes in `features/progress/format.ts`).
  - Push needs an EAS project id (`eas init`, free) and FCM credentials for Android in EAS (a free Firebase
    project). Until then, registration reports "unavailable" and everything still appears in the inbox.
  - Categories include `support` (replies to your requests), `announcements` and `offers`. Offers are off unless
    the person turns them on; campaigns only reach people who did.

## Help & feedback

Profile → Help & feedback (`app/(app)/help`, `features/support`, `support` i18n namespace):

- **Hub** (`/help`): "Write to support", your requests (`GET /v1/support/tickets`) with a status pill, and
  "Rate NutriX or send feedback".
- **Contact support** (`/help/new`): subject (3–200), category chips, message (up to 5,000), checked with the API's
  limits before `POST /v1/support/tickets`, then straight to the thread.
- **Thread** (`/help/[id]`): messages (staff replies tinted), a note when resolved, and a reply box unless closed.
  The inbox item for a staff reply links to `/support/tickets/<id>`, which `routeForLink` maps to `/help/<id>`.
- **Feedback** (`/help/feedback`): 1–5 stars (a radio group with 48 dp targets) and an optional note, sent to
  `POST /v1/feedback` with `screen`, `appVersion` and `platform`.
- **Offline**: requests and feedback are **not** queued. A support message is something people expect to see
  arrive, and a delayed send could duplicate or cross a staff reply. When offline the screen says "You're offline.
  What you wrote is still here", and the text stays in the form. Rate limits (429) and closed requests (409) get
  their own messages.
- **When the app asks for a rating** (`features/support/rating.ts`, `RatingNudge` on Today):
  - only after a good moment: a finished workout (`workout/session.tsx`) or closing the badge celebration;
  - only on Today, so never during a workout, and only within 3 days of that moment;
  - at most once every 60 days, counted from when it was shown, dismissed or answered;
  - "Not now" dismisses it; a star opens the feedback screen with that rating. The state is stored on the device per
    account (`nutrix.rating.<userId>`).
- **Suspended accounts**: sign-in returns 403 `FORBIDDEN`. The message says the account is suspended and to contact
  support, adding the address when `EXPO_PUBLIC_SUPPORT_EMAIL` is set. A refresh for a suspended account fails with
  401, so an open app signs out to the login screen, which shows the same message on the next attempt.
- The grievance officer isn't named in the app yet: the privacy notice still has a placeholder for it.

## Design system

- **Look**: editorial. Cream and ink surfaces, a deep forest green for primary actions and health, and
  brass for highlights such as records, streaks, badges and the main call to action on dark panels. The welcome
  screen and Today's workout card are dark "feature" panels (`Card tone="feature"`).
- **Theme**: tokens are in `src/theme/tokens.ts` (palette, chart colours, spacing, radius, type roles, elevation).
  Light and dark themes follow the system, or the user's choice in Settings. `src/theme/__tests__/contrast.test.ts`
  checks every text and background pair against WCAG AA (4.5:1) in both themes. Run it after any colour change.
- **Type**: Cormorant Garamond for `display`, `title` and `heading` (with lining figures, so numbers read
  plainly), and Manrope for body text, labels and the `overline` role. Hindi uses Noto Serif and Noto Sans
  Devanagari. `Text` picks the family from the role, weight and script (`src/theme/fonts.ts`), so don't set
  `fontFamily` or `fontWeight` by hand. Fonts load in the root layout, and the splash screen stays up until they do.
- **Kit** (`src/components/ui`): `Button` (primary, accent, secondary, outline, ghost, danger, onDark), `Card`
  (default, soft, primary, accent, feature), `SectionHeader`, `StatTile`, `Divider` (`accent` for the short brass
  rule), `Pill`, `Notice`, `ProgressBar` (primary, accent, onDark), `Chips`, `Stepper`, `Toggle`, `TextField` and `Screen`.
  On the web, `Screen` centres content in a 480 px column. Stack headers share `useHeaderOptions()`
  (`src/theme/navigation.ts`).
- **Icons**: `assets/images/*.png` are a cream serif "N" over a brass rule on forest ink. They are generated by a
  small PIL script from the bundled Cormorant font. The splash background is `#132019`.
- **Accessibility**: see [accessibility.md](accessibility.md) for the audit. In short: 48 dp touch targets, roles
  and states on every control, results of actions announced, text resizable to 200% (also on the web, where
  `ThemeProvider` reads the browser's text size), contrast of every token pair tested in both themes.
- **Motion** (`src/components/ui/motion.ts`, Reanimated 4): buttons and pressable cards scale slightly while
  pressed; progress bars fill on show; a completed set's check pops in; badge medals pop in one after another;
  a newly logged food entry slides in (entries already there when a screen opens don't animate:
  `LayoutAnimationConfig skipEntering`). Nothing lasts longer than ~0.5 s, and with "Remove animations" (Android)
  or "Reduce motion" (browser) nothing moves. Haptics (`tap()` in `features/workouts/haptics.ts`) on set done,
  logs saved and validation errors; native only.
- **Performance on low-end phones**:
  - Long, growing lists are virtualized `FlatList`s with memoized rows: the inbox and workout history (both load
    the next page as the end comes into view, with a "Load more" button for keyboard and switch users), coach
    chats. Other lists are bounded (90 days of body metrics, 20 search results, one day of food).
  - The workout logger's once-a-second clock is its own component, so the tick re-renders one label instead of
    every exercise and set row. The React Compiler memoizes the rest.
  - Progress photos are shown with `expo-image`, which decodes them at the size shown rather than full resolution.
  - Charts are hand-drawn SVG (no chart library), so the Progress tab adds little to start-up.
- **Strings**: every string goes through i18next. Hindi translations are in
  `src/i18n/locales/hi/*.json` and need a native-speaker review before launch.

## Running

```bash
npm install                       # at the repo root (npm workspaces)
cp apps/mobile/.env.example apps/mobile/.env   # optional: EXPO_PUBLIC_API_URL
npm run mobile:web                # browser at http://localhost:8081 (backend must allow this origin)
npm run mobile                    # Expo dev server: press a for an Android emulator, or scan with Expo Go
```

The backend must be running (`npm run dev` in NutriX_Backend).

- **Android emulator**: the app reaches the backend at `http://10.0.2.2:4000`.
- **Physical phone**: set `EXPO_PUBLIC_API_URL` to your computer's LAN address.

## Builds

Android release builds use EAS Build:

- `eas build -p android --profile preview` gives an APK for testers.
- `--profile production` gives an AAB for Play.

EAS has a free tier with queued builds. Paid plans give priority builds. A local build needs the
Android SDK and JDK (`npx expo run:android`).

The Play Store listing needs:

- a Google Play developer account (one-off US$25);
- the app signing key;
- privacy policy and Data safety answers (drafts in `docs/plan/06-safety-privacy-compliance.md`).

## Privacy centre

Profile → Privacy & legal (Google Play requires deletion inside the app; DPDP rights to access and erasure):

- **Privacy choices** (`settings/privacy`): every consent with its notice version; withdrawing health consent
  erases the health answers.
- **Download my data** (`settings/my-data`): `GET /v1/privacy/export`, one JSON file (5 a day), saved through the
  share sheet on Android or as a browser download (`src/lib/shareFile.ts`). Progress photos are not in it; they
  never leave the phone.
- **Delete account** (`settings/delete-account`): explains what is erased, the 30-day grace, that Play
  subscriptions are cancelled separately and that photos stay on the phone. Confirms with the password, or with
  a 6-digit code emailed to Google-only accounts, plus an "I understand" tick. The request ends every session,
  so the app signs out at once and the welcome screen confirms the date (`deletionNotice`).
- **Grace period**: signing in again works; Today and Profile show a banner from `Me.deletionScheduledFor` with
  "Cancel deletion" (`DELETE /v1/privacy/deletion`).

## Premium, Play Billing and ads

Code: `src/features/billing/`. The server decides who is premium; the app never unlocks anything on its own.

### Contract

Types come from the generated API schema (`Schemas['BillingPlans' | 'Entitlement' | 'AdsConfig']`):

| Endpoint                          | Used for                                                                                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/billing/plans`           | Plans with `period`, `amountPaise` (GST included), `perMonthPaise`, `savingsPercent`, `providers.play.{available, productId, basePlanId}`; `benefits[{ key, en, hi, available }]`; `taxNote` |
| `GET /v1/billing/entitlement`     | `tier`, `status`, `source`, `planId`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `graceUntil`, `features` (`adFree`, AI limits), `playAccountId`, `pendingCheckout`                            |
| `POST /v1/billing/play/purchases` | `{ productId, purchaseToken }` → entitlement                                                                                                                                                 |
| `GET /v1/ads/config`              | `enabled`, `reason`, `testMode`, `nonPersonalizedOnly`, `placements.{today_banner, progress_native, diet_banner}`, `blockedScreens`, `frequency.{maxPerScreen, minRefreshSeconds}`           |

`POST /v1/billing/play/purchases` errors:

| Error                                   | What the user sees                                      |
| --------------------------------------- | ------------------------------------------------------- |
| `ALREADY_SUBSCRIBED` (409)              | This account already has Premium, e.g. from the website |
| `PURCHASE_IN_USE` (409)                 | The Play subscription belongs to another NutriX account |
| `INVALID_SIGNATURE` (400)               | Verification failed                                     |
| `PAYMENT_PROVIDER_ERROR` (502), offline | Confirmed later                                         |
| 503                                     | Play isn't configured on the server: "coming soon"      |

`GET /v1/me` also carries an `entitlement` summary. It is the offline fallback before a full answer was ever
cached.

`playAccountId` (64 hex characters, derived on the server, never the user id or email) goes to Play as
`obfuscatedAccountId`. A purchase token can then only be claimed by the account that bought it.

### Entitlement

- `useEntitlement()`: premium and ad-free flags from `GET /billing/entitlement`.
- **Offline cache:** the answer is cached per account. Offline, the cached answer is used until its period ends,
  plus 3 days for a renewal the app hasn't heard about. With nothing cached, the user counts as free.
- **Premium:** decided by the server's `tier`.
- **Cached answers stop counting** when `status` is `on_hold`, `paused` or `expired`, or after the period plus
  leeway.
- **Ad-free:** premium, or `features.adFree` on a free account (e.g. a grant).
- **Sources:** a website (Razorpay) subscription or a grant counts exactly like Play.
- **Where it shows:** Profile has a Premium row and a badge.

### Paywall (`/premium`)

- **Reached from:** Profile → Premium, and the small "Remove ads" link beside an ad. There are no pop-ups, and
  it never appears during a workout, onboarding, health or coach screens.
- **Content:**
  - What Premium includes today: no ads.
  - What comes later: AI coach and weekly analysis.
  - That everything free stays free.
- **Benefits:** from the server, split into available now and coming later (the AI features while AI is off).
- **Prices:** Play's localized prices when Play can sell; otherwise the server's (₹29 a month, ₹249 a year,
  saving 28%, GST included).
- **States:**
  - **Purchasable:** restore purchases, plus the auto-renew terms and the Terms of Service link.
  - **Premium:** plan, source, renewal or end date, a grace warning, and Manage subscription (Play's page).
    Website subscriptions are managed on the website.
  - **Web, Expo Go, or Play not set up on the server:** "Subscriptions in the app are coming soon". The app never
    points Android users to another way to pay (Play policy).

### Play Billing (expo-iap 6.8, Play Billing Library 9.1)

`expo-iap` was chosen over `react-native-iap` 17. Both come from the same OpenIAP maintainers and implement the
same Billing 9.x protocol. expo-iap is a plain Expo module with a config plugin, while react-native-iap 17 also
needs `react-native-nitro-modules`.

The flow lives in `purchaseFlow.ts` (pure, unit-tested) on top of `playStore.ts` (the expo-iap facade):

1. Connect to Play and fetch the base-plan offers of the subscription product.
2. `requestPurchase` with the offer token and `obfuscatedAccountId`.
3. The purchase event triggers `POST /billing/play/purchases`.
4. Only after the server confirms, `finishTransaction` (acknowledge).

Edge cases:

- **Offline or server error while verifying:** the purchase stays unfinished. It is picked up on the next start,
  or by Restore. The server also acknowledges on its side, so Play's 3-day auto-refund can't hit a paid user.
- **Pending payments:** shown as pending, then verified when Play completes them.
- **Cancelled sheet:** silently back to the plans.
- **"Already owned":** triggers a restore.
- **Duplicate purchase events:** verified once.

`native/modules.ts` loads expo-iap and AdMob lazily, and only in an Android build. Its `.web.ts` twin keeps both
out of the web bundle, so Expo Go and the web never import them.

### Ads (react-native-google-mobile-ads 17.6)

- **Where:** a banner on Today, Progress and Diet only, and only while that placement is enabled and the screen
  isn't in `blockedScreens`. Workout (including workout history, though the server has a placement for it),
  onboarding, health, coach, privacy and premium screens are blocked in code, whatever the server says. The
  `progress_native` placement renders as a banner until a native layout is designed.
- **Who and when:**
  - Never for premium or ad-free users.
  - Never before the entitlement is known.
  - Never on the web or in Expo Go.
  - Only after the consent step.
- **Consent:** Google's UMP `AdsConsent.gatherConsent()` runs before the SDK is initialised. Android has no ATT,
  so UMP is the whole consent flow. Ads are non-personalised unless both are true:
  - Google's consent allows personalised ads (`selectPersonalisedAds` and `storeAndAccessInformationOnDevice`);
  - the user turned on "Personalised ads" in NutriX's own privacy choices.

  Where Google requires it (EEA, UK), Privacy settings shows "Ad privacy choices".

- **Frequency caps:** at most `maxPerScreen` ads on a screen at a time. A screen asks for a new ad at most every
  `minRefreshSeconds`; coming back sooner shows none. Both reset when the app goes to the background.
- **Not included:** rewarded and interstitial ads.
- **Ids:**
  - `app.json` carries Google's public **test** app id; set `ADMOB_ANDROID_APP_ID` at build time for a real
    one (`app.config.js`).
  - Banner unit: the placement's `unitId`, else `EXPO_PUBLIC_ADMOB_BANNER_ANDROID`, else Google's test unit. In
    `testMode` only Google's test unit is used.
  - Test ids never show real ads or earn money.

### Making a build that can buy and show ads

Play Billing and AdMob are native code, so they don't run in Expo Go or the browser. You need a development build:

```bash
npm i -g eas-cli && eas login          # free Expo account
cd apps/mobile && eas build -p android --profile development
```

Install the APK on a phone or emulator, then run `npx expo start --dev-client`. A local alternative,
`npx expo run:android`, needs the Android SDK and a JDK.

### What you set up later (outside the code)

**Play Console** (US$25 one-off developer account):

1. Create the app with package `in.nutrix.app`.
2. Upload a build to the internal testing track.
3. Create the subscription product `nutrix_premium` with base plans `monthly` (₹29) and `yearly` (₹249), both
   auto-renewing (the server's `providers.play` ids must match).
4. Add licence testers (their test cards are never charged).
5. Link a Google Cloud service account for the server's purchase verification, and turn on real-time developer
   notifications.

**AdMob** (free):

1. Create the Android app (it can be linked to Play once published).
2. Create one adaptive banner unit.
3. Set `ADMOB_ANDROID_APP_ID` and the banner unit (server config or `EXPO_PUBLIC_ADMOB_BANNER_ANDROID`).
4. Set up the UMP consent message under Privacy & messaging.
5. Declare the advertising ID in Play's Data safety form.

## Tests

- **Unit tests**: `npm test` runs Jest (jest-expo) for pure logic (form mapping and validation,
  session reducer, sync outbox, text scaling, announcements, deletion helpers, file sharing) and for components
  with React Native Testing Library (onboarding steps, charts, the delete-account flow and grace banner, session
  restore, the paywall, Play purchase flow, entitlement cache and ad placement rules, help and feedback screens,
  the rating prompt rules and support links). Reanimated is replaced by a small mock in `jest.setup.js` in which animations finish at once.
- **CI also checks** formatting, types and lint, and runs a web export to catch bundling errors.
