# NutriX website (`apps/web`)

Next.js 16 (App Router, React 19, TypeScript), CSS Modules plus CSS variables, no Tailwind. The design follows the
app's tokens (`apps/mobile/src/theme/tokens.ts`): cream, ink and brass, Cormorant Garamond headings with Manrope body
text, Noto Devanagari on Hindi pages, a dark editorial hero, forest green as the primary colour, and blue/orange for
charts. Dark mode follows the system, and a toggle stores the choice (`nutrix.theme` in localStorage).

```bash
npm run web          # next dev on http://localhost:3000 (needs the API on NUTRIX_API_URL)
npm run web:build    # production build
npm run start -w @nutrix/web
```

Environment (`apps/web/.env.example`): `NUTRIX_API_URL` is server-only, `NEXT_PUBLIC_SITE_URL` is used for canonical URLs,
the sitemap and OpenGraph, and `NEXT_PUBLIC_APP_URL` is where "Open the NutriX app" points. No secrets live in the web
app.

## Routes

English has no prefix and Hindi lives under `/hi`. `src/proxy.ts` rewrites English requests to the internal `/en` tree
and 308-redirects `/en/...` to the unprefixed URL. Every public page has a canonical URL, `hreflang` en/hi/x-default
links and OpenGraph tags.

| Public (static or ISR)                                       | Notes                                                                                                                       |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `/`, `/features`, `/pricing`                                 | Pricing from `GET /v1/billing/plans` (₹29/month, ₹249/year). Buy buttons only when web checkout is configured. FAQ JSON-LD. |
| `/exercises`, `/exercises/[slug]`                            | Filters for muscle, equipment and location (filtered views are `noindex`). HowTo and Breadcrumb JSON-LD.                    |
| `/foods`, `/foods/[slug]`                                    | Search. Values per 100 g and per serving, USDA source and grade. NutritionInformation JSON-LD.                              |
| `/recipes/[slug]`                                            | Recipe JSON-LD, ingredients linked to foods.                                                                                |
| `/blog`, `/blog/[slug]`                                      | Three articles in `src/content/blog/*.{en,hi}.md`, each with a "not medical advice" note.                                   |
| `/legal/[doc]`                                               | Rendered from `GET /v1/legal/:doc`, with a draft banner. Raw HTML in the markdown is dropped.                               |
| `/delete-account`, `/delete-account/confirm`                 | Public deletion request. The emailed link only confirms when the button is pressed, so link scanners can't delete accounts. |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Server actions with `useActionState`.                                                                                       |
| `sitemap.xml`, `robots.txt`, 404                             | The sitemap comes from `GET /v1/public/sitemap` plus the static pages and articles, in both languages, with alternates.     |

Detail pages use ISR (`revalidate = 3600`). By default they render on their first request: prerendering about 1,200
pages at build time trips the API's public rate limit (300/min). To prerender them, set `PRERENDER_CONTENT=1` and raise
the limit for the build machine.

Dashboard pages (`/app/...`, `/hi/app/...`) are dynamic, `private, no-store` and `noindex`:

- Today
- Workouts (plan and history, with personal records)
- Meals (week and day view, regenerate, shopping list)
- Food log (by day, log a planned meal, remove entries, water quick add and removal, 14-day history)
- Progress (weight trend chart, intake, sleep and steps charts, each with a table alternative; weight, sleep and steps
  forms; recent entries with delete; badges; insights)
- Reports (weekly reports and their detail pages; CSV and PDF downloads)
- Inbox (mark one or all as read; app deep links mapped to dashboard pages)
- Billing (plan, cancel at period end, payment history and receipts; checkout and success pages)
- Privacy centre
- Settings
- Help & feedback (`/app/help`: contact support, your requests, rate NutriX; `/app/help/[id]`: the thread and reply)

## Help & feedback

- **Contact support** (`createTicket` in `src/actions/support.ts`): subject (3–200), category, message (up to
  5,000). Checked in `lib/support.ts` with the API's limits, then `POST /v1/support/tickets`. On success the page moves
  to the thread with a "Sent. Request #N is open" notice; on an error the form keeps what was typed.
- **Requests and thread**: `GET /v1/support/tickets` and `GET /v1/support/tickets/{id}`. Staff messages are tinted;
  a resolved request shows a note, and a closed one has no reply box (the API answers 409). Replies go to
  `POST /v1/support/tickets/{id}/messages`.
- **Inbox links**: a staff reply creates an inbox item linking to `/support/tickets/<id>`; `webPathFor` sends it to
  `/app/help/<id>`.
- **Rate NutriX**: 1–5 radio stars plus an optional note (up to 2,000) to `POST /v1/feedback` with
  `screen: 'web/help'` and `platform: 'web'`. The website never prompts for a rating; the form is always on the page.
- 429 (too many requests) shows "wait a few minutes"; 401 goes to the session-ended page, as elsewhere.
- **Suspended accounts**: sign-in returns 403 `FORBIDDEN`. The login form says the account is suspended and to
  contact support, adding "write to <email> from your account's address" when `NEXT_PUBLIC_SUPPORT_EMAIL` is set.
  A suspended person can't sign in, so in-app support isn't open to them; the email is the way in.
- The privacy notice has no grievance officer yet (the legal draft is a placeholder), so the help page doesn't name
  one. Add it once the legal text is final.

## CMS publish webhook (`POST /api/revalidate`)

When staff publish an exercise, food or recipe, the API (`HttpWebRevalidator`) posts
`{type, keys, paths, version}` with `X-NutriX-Timestamp` (unix seconds) and
`X-NutriX-Signature: sha256=<hex HMAC-SHA256 of "<timestamp>.<raw body>">`.

- `src/app/api/revalidate/route.ts` checks the signature with `timingSafeEqual` against `WEB_REVALIDATE_SECRET`,
  refuses timestamps more than 5 minutes off (replays), bodies over 16 KB (413) and bad signatures (401). Without
  the secret it answers 503.
- `lib/revalidate.ts` keeps only content paths (`/exercises`, `/foods`, `/recipes`, their detail pages, the `/hi`
  versions and `/sitemap.xml`, at most 50) and maps English ones to the `/en` tree, because `revalidatePath` takes the
  rewrite's destination. Everything else is dropped.
- `revalidatePath` from a route handler marks the page stale; it regenerates on its next visit.
- Set the same secret on both sides: the web's `WEB_REVALIDATE_SECRET` and the API's `WEB_REVALIDATE_SECRET`, with
  the API's `WEB_REVALIDATE_URL` pointing at `https://<site>/api/revalidate`. The `/api` path is outside the proxy,
  so the request isn't rewritten or redirected.

## Auth: a backend-for-frontend

Tokens never reach browser JavaScript.

- `nx_at` holds the access token. The cookie expires 30 s before the token.
- `nx_rt` holds the refresh token and lasts as long as it.
- Both are `httpOnly`, `SameSite=Lax` and path `/`, and `Secure` in production (`src/lib/auth/cookies.ts`).
- Server components and actions call the API through `sessionApi()`, which reads the cookies and forwards the browser's
  `X-Forwarded-For` and `User-Agent` (so rate limits and the session list see the person), plus
  `X-Client-Platform: web` for the privacy audit trail.
- The proxy refreshes before rendering. On `/app` requests without `nx_at` but with `nx_rt`, it exchanges the refresh
  token and sets the new cookies on both the request and the response. An invalid refresh token goes to `/login?next=`.
  An unreachable API renders anyway, and the page's error boundary explains.
- Refresh is single-flight with a 60 s result cache (`src/lib/auth/refresh.ts`). The backend rotates refresh tokens and
  treats a reused one as theft, so parallel requests must never present the same token twice. The cache is per
  process: a multi-instance deployment needs sticky sessions or a shared cache (see the gaps below).
- When a call still gets a 401 after refreshing, `authed()` sends the person to `/app/session-ended`. That route
  handler clears the cookies (pages can't) and redirects to `/login?ended=1`, so a revoked session can't loop between
  `/login` and `/app`.
- CSRF protection has three layers. Next.js server actions check `Origin` against `Host`, cookies are `SameSite=Lax`,
  and the CSP sets `form-action 'self'`. The download route handlers are GET-only and read-only.
- `safeNext()` only accepts same-site relative paths after sign-in, which closes open redirects.

### Onboarding incomplete

Decision: plan pages (Today, Workouts, Meals, Food log, Progress) show a "Finish setting up in the NutriX app" panel
with step progress and a link to the app, instead of a second copy of the long onboarding form. Onboarding includes the
optional, separately consented health questions, which are better done once, in one place. Privacy, settings, inbox
and reports keep working, so data rights never depend on finishing setup.

## Behaviour rules

- **Hidden calories.** When `display.showCalorieNumbers` is false, no kcal number is shown anywhere. Today shows
  planned meals logged, Meals and Food log show grams and protein, and the Progress intake chart switches to protein.
  This goes through `kcalText()`, which is tested.
- **Hindi.** `src/i18n/hi.ts` is a full translation. A test checks that it has the same keys, list lengths and
  placeholders as English, and that no long string was left untranslated. The label tables (muscles, slots, consents
  and so on) come from the app's locales.
- **Accessibility (WCAG 2.2 AA).** Every page has a skip link and one `h1`. Fields have labels, `aria-invalid` and
  `aria-describedby` for help and error text. Form messages use `role="alert"` or `role="status"`. Charts are
  `role="img"` with a description and a "Show as table" alternative. The dashboard nav uses `aria-current`. Icon-only
  and repeated buttons carry visually hidden context (for example "Remove: Coconut chutney"). Touch targets are at least 40 px (WCAG 2.2 AA asks for 24 px). The site respects `prefers-reduced-motion`, and the colours are the app's checked palette.
- **States.** A loading skeleton covers `/app`. Each list has an empty state. There are error boundaries for the site
  and the dashboard, the dashboard one keeping the sidebar. Every button submits a server action or links somewhere, so
  there are no dead buttons.

## Privacy centre

- Consents come from `GET /v1/privacy/consents`. A grant or withdrawal sends `PUT /v1/privacy/consents/:purpose` with
  the current notice version and `channel: 'web'`.
- Withdrawing asks for confirmation using the app's consequence text. For health data, that text says the saved
  answers are deleted now.
- A changed notice shows "Accept updated notice". Purposes whose feature isn't live yet say so.
- Required consents link to their documents instead of offering a toggle.
- Data export streams `GET /v1/privacy/export` through `/app/download/my-data`.
- Deleting the account requires re-authentication with a password, or an emailed code for Google-only accounts
  (`POST /v1/privacy/deletion/code`). It also requires a confirmation tick box and a browser confirm. The request
  schedules deletion in 30 days (the API signs out every session), then clears this browser's session and shows the date.
- While deletion is scheduled, every dashboard page shows a banner with "Keep my account" (`DELETE /v1/privacy/deletion`).
  A 409 means erasure has started and can no longer be cancelled.
- The public flow sends `POST /v1/public/deletion-requests` and gives the same answer whether or not the account exists.
  `/delete-account/confirm?token=` posts `/confirm` only when the button is pressed. `INVALID_LINK` shows "request a new
  link".

## Billing (Razorpay, Phase 9)

Premium on the web is a Razorpay subscription. The page never decides that a payment succeeded: the API checks Razorpay's
signature (and later webhooks keep it in step).

- **Pricing** (`/pricing`) reads plans, prices, the GST note and the Premium benefits from `GET /v1/billing/plans` (cached
  for five minutes). Benefits whose feature isn't live yet (the AI coach and analysis) are marked "when it launches". If
  billing can't be reached, or web checkout isn't configured for every plan, the page falls back to "Premium launches
  soon" and shows no buy buttons.
- **Checkout** (`/app/billing/checkout?plan=premium_monthly|premium_yearly`). Signed-out visitors go through sign-in
  and come back. The page:
  1. refuses if the person already has Premium (`canSubscribe`), the plan is unknown, or checkout isn't configured;
  2. on "Continue to payment", calls the `startCheckout` server action → `POST /v1/billing/razorpay/subscriptions`
     (with an `Idempotency-Key`; the API reuses a recent unpaid subscription for the same plan). No amount is sent from
     the browser;
  3. opens Razorpay Checkout (`checkout.js`, loaded only on this page) with the subscription id;
  4. sends Razorpay's `razorpay_payment_id`, `razorpay_subscription_id` and `razorpay_signature` to the `verifyCheckout`
     server action → `POST /v1/billing/razorpay/verify`;
  5. goes to `/app/billing/success`, which shows Premium once the entitlement says so, or waits and re-checks (every 3 s,
     ten times) while Razorpay's confirmation is pending.

  Closing the window, a failed payment (`payment.failed`) and a script that can't load each show their own message with
  "Try again"; retries reuse the same subscription. A "Test mode" ribbon appears when the key id is a `rzp_test_` key.

- **CSP.** Only the checkout page's policy allows Razorpay (`script-src https://checkout.razorpay.com`, `frame-src
https://api.razorpay.com`, `connect-src https://api.razorpay.com https://lumberjack.razorpay.com`, `img-src
https://*.razorpay.com`); every other page keeps the strict policy. A policy is fixed when a document loads, so if the
  checkout page is reached by in-app navigation (for example straight after signing in) it reloads itself once.
  Links to checkout are plain `<a>` for the same reason.
- **Billing** (`/app/billing`): plan, status, source, renewal or end date (in the person's time zone), and a banner for
  grace, on hold, paused, pending, cancelled-at-period-end and ended. Web subscriptions can be cancelled at period end
  (`POST /v1/billing/razorpay/cancel`, with a confirm). Google Play subscriptions say "Managed in Google Play" and link
  to Play's subscription centre; granted Premium has nothing to pay or cancel. Payment history comes from
  `GET /v1/billing/payments`, with receipt PDFs for web payments.
- The dashboard header shows a Premium badge, and the privacy centre warns before account deletion when a subscription
  still renews (web: cancel it in Billing; Play: deleting the account doesn't stop Play billing).
- **Ads.** The website shows no ads: none in the dashboard, and AdSense isn't set up. AdSense needs a live domain and
  Google's approval first; when it comes, it belongs on content pages only and never for Premium.

## Downloads

`/app/download/[kind]` streams these from the API without storing them:

| Kind           | Source                                  |
| -------------- | --------------------------------------- |
| `progress-csv` | `/v1/progress/export.csv`, last 90 days |
| `report-week`  | `/v1/progress/report.pdf?range=week`    |
| `report-month` | `/v1/progress/report.pdf?range=month`   |
| `my-data`      | `/v1/privacy/export`                    |
| `receipt`      | `/v1/billing/payments/{id}/receipt.pdf` |

It passes on `Content-Type` and `Content-Disposition`. A failure redirects back with a message.

## Web and Android parity

| Feature                                           | Web             | Android | Why                                                                                                                |
| ------------------------------------------------- | --------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| Sign in, register (18+ age gate, consents), reset | ✅              | ✅      |                                                                                                                    |
| Onboarding (including health questions)           | Link to the app | ✅      | One long flow in one place; see above.                                                                             |
| Today summary, streaks, water quick add           | ✅              | ✅      |                                                                                                                    |
| Workout plan and history, personal records        | ✅ view         | ✅      |                                                                                                                    |
| Guided workout logging (sets, rest timer)         | ❌              | ✅      | App-only. It needs offline storage, timers, haptics and a phone in hand at the gym; the web has no offline outbox. |
| Exercise swaps                                    | ❌              | ✅      | Tied to the guided session flow.                                                                                   |
| Meal plan week and day, regenerate, shopping list | ✅              | ✅      |                                                                                                                    |
| Meal swaps and portion edits                      | ❌              | ✅      | Interactive pickers; planned for the web later.                                                                    |
| Food log: log planned meals, remove, water        | ✅              | ✅      |                                                                                                                    |
| Food search and quick add                         | ❌              | ✅      | Planned for the web; the app has the offline search cache.                                                         |
| Progress charts, weight, sleep and steps logging  | ✅              | ✅      |                                                                                                                    |
| Progress photos                                   | ❌              | ✅      | App-only by design: photos stay on the phone and are never uploaded, so the website cannot show them.              |
| Weekly reports, CSV and PDF exports               | ✅              | ✅      |                                                                                                                    |
| Notifications inbox                               | ✅              | ✅      |                                                                                                                    |
| Contact support, requests and replies, feedback   | ✅              | ✅      | The app also asks for a rating after a good moment; the website only offers the form.                              |
| Reminder settings, push                           | ❌              | ✅      | Push delivery is on the phone.                                                                                     |
| Privacy centre (consents, export, deletion)       | ✅              | ✅      |                                                                                                                    |
| Buy Premium                                       | ✅ Razorpay     | ✅ Play | Each store's own billing: Play Billing in the Android app, Razorpay (UPI, cards) on the web. One entitlement.      |
| Manage or cancel a subscription                   | ✅ web subs     | ✅      | Play subscriptions are managed in Google Play; the website links there.                                            |
| Account settings, sessions, sign out everywhere   | ✅              | ✅      |                                                                                                                    |
| AI coach and AI plans                             | ❌              | Hidden  | AI is off (no paid calls until approved).                                                                          |

## Quality checks

`npm test -w @nutrix/web` runs 93 Vitest tests:

- cookies and `safeNext`;
- refresh (single-flight, the 60 s cache, invalid tokens, outages);
- formatters (hidden calories, time zones, dates);
- locale paths;
- i18n parity;
- frontmatter and safe markdown;
- the sitemap;
- age gate and password rules;
- ULIDs, deep links, user agents and chart scales;
- support form checks, ticket links and the suspended-account message;
- the revalidate webhook (signatures, replays, path mapping, the route handler);
- component tests for Field, BarChart, ChartTable and Meter.

Typecheck runs `next typegen` and then `tsc`, and lint uses eslint-config-next. CI also runs `next build` without
prerendering content.

### Lighthouse (12.x, `next start`, headless Chromium, run on 2026-12-23)

| Page                      | Mobile perf (3 runs) | Desktop perf | Accessibility | Best practices | SEO |
| ------------------------- | -------------------- | ------------ | ------------- | -------------- | --- |
| `/`                       | 86–90                | 100          | 100           | 100            | 100 |
| `/exercises/arnold-press` | 91–92                | 100          | 100           | 100            | 100 |
| `/foods/almonds`          | 90–93                | 100          | 100           | 100            | 100 |

The mobile runs used Lighthouse's default simulated slow 4G and a 4× CPU slowdown, on a shared machine (load average
2–6). On mobile the home page is just under 90 in some runs. Its LCP is 2.6 s, and most of its total blocking time is
style and layout work plus framework hydration. Two changes helped: inlining CSS (`experimental.inlineCss`) and not
downloading Devanagari fonts on English pages.

## Known gaps

- The CSP allows `'unsafe-inline'` for scripts (the theme bootstrap and JSON-LD). Moving to per-request nonces would
  make every page dynamic; revisit with `cacheComponents`.
- The refresh cache lives in memory per process. With more than one web instance, use sticky sessions or a shared
  store (Redis), or a reused refresh token could sign people out.
- The backend must trust the web server's `X-Forwarded-For` (set `TRUST_PROXY` to the right hop count). Otherwise rate
  limits and the session list see the web server's address.
- On the web there's no food search, quick add or meal swaps, and no guided workouts or photos (see parity).
- Mobile Lighthouse performance on the home page is around 86–90 rather than a steady 90 or more.
- There's no web page for notification preferences, so the new `offers` opt-in (off by default) is set in the app.
- No public support email is configured yet (`NEXT_PUBLIC_SUPPORT_EMAIL`); until it is, suspended people only see
  "contact support".
- `GET /v1/billing/plans` doesn't say whether Razorpay is in test mode, so the "Test mode" ribbon appears on the
  checkout page only after the subscription is created (Razorpay's own window also marks test mode).
