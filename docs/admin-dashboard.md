# NutriX admin dashboard (`apps/admin`)

The staff console for support, content, billing, settings and security. It runs on Next.js 16 (App Router, React 19,
TypeScript), the same version as `apps/web`. The UI is English only; content editing shows English and Hindi fields side
by side. It uses the NutriX design system (cream, ink and brass, Cormorant headings, Manrope text, light and dark), in a
denser layout: tables with sticky headers, filter bars, cursor or page pagination, and empty, loading and error states.

```bash
npm run admin          # next dev on http://localhost:3001 (needs the API on NUTRIX_API_URL)
npm run admin:build    # production build
npm run start -w @nutrix/admin
```

Environment (`apps/admin/.env.example`):

- `NUTRIX_API_URL` is read on the server only, because the browser never calls the API.
- `ADMIN_SITE_URL` is the dashboard's own origin.

The dashboard holds no secrets. The backend API reference is `../NutriX_Backend/docs/admin.md` (staff auth, users, billing,
AI, config, campaigns, support, analytics, audit) and `docs/cms.md` (content workflow).

## Architecture

The dashboard is a BFF, like the website. Server components and server actions call the API with the staff member's
tokens, which live only in httpOnly cookies.

- **Shared code.** `lib/auth/{cookies,refresh,session}.ts` are adapted copies of the website's (staff device name,
  admin cookie names, staff error codes). They weren't extracted into a shared package, so the website could change at
  the same time. A `packages/web-kit` is a possible clean-up later.
- **Refresh.** `src/proxy.ts` refreshes the access token from the refresh cookie before rendering, single-flight with a
  60-second cache, as on the website. Refresh goes through the normal `/v1/auth/refresh`, and the API keeps the admin
  session's idle and absolute limits.
- **Cookies.** The names are `nxa_at`, `nxa_rt` and `nxa_mfa`: separate from the website's, so a site sign-in is never an
  admin sign-in. In production they get the `__Host-` prefix (Secure, `Path=/`, no Domain). All are `SameSite=Strict` and
  httpOnly. The sign-in challenge token (`nxa_mfa`) lives 9 minutes.
- **Headers** (`next.config.ts`):
  - a strict CSP: `default-src 'self'`, no third-party origins, `frame-ancestors 'none'`, `form-action 'self'`, and
    `img-src 'self' data:` (QR codes are inline SVG);
  - `X-Frame-Options: DENY`, `X-Robots-Tag: noindex, nofollow, noarchive` and `robots.txt` disallowing everything;
  - `Referrer-Policy: no-referrer`, COOP same-origin, a Permissions-Policy, HSTS in production, and
    `Cache-Control: private, no-store` on every page.
- **Navigation.** `GET /v1/admin/me` (cached per request) gives the role and permissions, and the sidebar shows only the
  sections they open (`lib/permissions.ts`):

  | Section   | Needs                |
  | --------- | -------------------- |
  | Overview  | `analytics:read`     |
  | Users     | `users:read`         |
  | Billing   | `subscriptions:read` |
  | Content   | `content:write`      |
  | AI        | `ai:costs:read`      |
  | Settings  | `config:write`       |
  | Campaigns | `users:write`        |
  | Support   | `support:tickets`    |
  | Audit log | `audit:read`         |
  | Staff     | `roles:write`        |

  Pages check again and show a "not available for your role" notice. The API is still the authority.

### Sign-in

`components/SignInFlow.tsx` uses the server actions in `actions/auth.ts`, one step at a time:

1. Email and password: `POST /v1/admin/auth/login`. The challenge token goes into the httpOnly `nxa_mfa` cookie, never
   into the page.
2. Forced password change if the account has a temporary password: `POST /v1/auth/mfa/password`.
3. Authenticator enrolment if needed: `POST /v1/auth/mfa/enrol`. The `otpauth://` URI is drawn as an SVG QR code **on
   the server** (`qrcode`), and the key is shown for manual entry.
4. The 6-digit code, or "use a recovery code": `POST /v1/auth/mfa/verify`. Tokens are saved and the challenge cookie is
   cleared.
5. On the first sign-in, the recovery codes are shown once and must be confirmed with "I've saved these codes" before
   continuing.

`/invite?token=…` accepts a staff invitation (password, plus date of birth for a new account). The person then signs in
and enrols. Sign-out calls `POST /v1/admin/logout` and `/v1/auth/logout`, then clears the cookies.

### Writes, step-up and expiry

Every write is a server action wrapped in `adminAction` (`lib/action.ts`), which maps API errors to an `ActionResult`:

- **`403 STEP_UP_REQUIRED` becomes `stepUp`.** `AdminForm` (client) opens a modal that asks for a fresh authenticator
  code or a recovery code (`POST /v1/admin/step-up`), then retries the same submission, so nothing is typed twice. The
  sign-in code counts for 5 minutes, and so does each step-up.
- **`401` (`ADMIN_SESSION_EXPIRED`, `MFA_REQUIRED`, …) becomes `signedOut`.** The form goes to `/session-ended`, which
  clears the cookies and lands on `/login` with an explanation and `next=` back to the page. Server-rendered pages do the
  same through `authed()`.
- **Other failures.** `412` (ETag conflict) offers "Load the latest". `403 FORBIDDEN` shows the API's reason (for example
  the four-eyes rule). Validation errors go under their fields.

Audited writes need a reason (≥ 3 characters), and destructive ones also ask for confirmation.

## Pages

| Route                                                                                 | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`                                                                                   | KPIs from the nightly roll-ups (`/admin/analytics`): DAU/WAU/MAU, registrations, new paid, MRR (₹), churn, AI spend. Line charts (blue solid / orange dashed, gaps for missing days), each with a "Show as table" alternative, plus the onboarding funnel and a 7/30/90/365-day range. A notice explains missing days and the backfill command.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/users`, `/users/[id]`                                                               | Search by exact email or id; filters for role, status, plan and join date. The detail page shows the profile summary (masked), plan and grants, devices, consents and activity counts. Actions, each with a reason: reveal personal data (step-up), suspend or unsuspend, sign out everywhere, grant or end Premium, change role (super admin, step-up) and schedule deletion (step-up).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `/billing` (`?tab=payments`), `/billing/subscriptions/[id]`, `/billing/payments/[id]` | Subscriptions and payments with filters. Re-fetch or reconcile everything. Full or partial Razorpay refund (step-up). Play refunds point to Play Console.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/content`                                                                            | Library counts and the review queue (waiting, drafts, sent back, "only mine"). Admins see whether they may review each item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/content/[type]`, `/new`, `/[key]`                                                   | Lists by status and search. The structured editor for exercises, foods, recipes and badges: en/hi pairs, multi-selects from the backend vocabularies, list editors with reorder, and an **Advanced (JSON)** tab on the same document (fields the form doesn't show are kept). API validation (errors, warnings, safety changes) is shown at the top and under each field. The recipe ingredient picker has food search (combobox, arrow keys). The nutrition preview is computed by the server on each draft save. Workflow: start a draft, save (If-Match), submit, approve and publish (review note required for safety changes), send back with a comment, withdraw, comment, retire or restore with a note. A publisher who wrote or edited the revision sees why they can't publish (four-eyes). There are also a diff between any two revisions or live, the history, and read-only past revisions. |
| `/content/legal`, `/legal/[doc]`                                                      | The privacy notice, terms and disclaimer versions, read-only, in en and hi.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/ai`                                                                                 | Spend and calls per day, by feature and model, and the heaviest users. A clear **"AI is off: no API key"** (or "budget used up") state. The kill switch, daily budget, quotas, prices and routing are edited inline with typed forms.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `/settings`, `/settings/[key]`                                                        | Every config key from the registry. A typed form is generated from the key's JSON Schema (`lib/schema-form.ts`: booleans, numbers with limits, enums, nullable values, nested objects, maps such as feature flags, lists). Saving needs step-up and a reason, and sends `expectedVersion`. The page also shows the default value, the history, and rollback to any version.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/campaigns`, `/new`, `/[id]`                                                         | Name, en/hi title and text, in-app link, push or promotional, and a segment (plan, language, inactive days, onboarding not finished). "Count who'd get it" runs the dry run. Schedule now or at an India time, cancel, and see delivery counts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `/support`, `/support/[id]`, `/support/feedback`                                      | The ticket queue with counts by status, assigned to me or nobody, topic and user. Each ticket has the conversation, a reply or internal note, "then mark as", assign to me or unassign, and status. Feedback can be filtered by rating, with the 30-day average.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `/audit`                                                                              | Filters (action, staff, target, dates) with links from each cell, and "Verify the hash chain" with the result and head hash.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `/staff`                                                                              | Staff list, remove access (reason), pending invitations (cancel), and invite by email and role (step-up).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/account`                                                                            | This session's limits, and recovery codes remaining or regenerated (step-up, shown once).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## Tests and CI

`npm test -w @nutrix/admin` runs Vitest:

- cookies and `safeNext`;
- the single-flight refresh;
- the `failure()` mapping (step-up, expiry, ETag, four-eyes, validation);
- content paths and specs;
- schema-form widgets and checks;
- the campaign form-to-API body;
- the permissions-to-sidebar mapping, analytics series and chart scale;
- component tests in jsdom: the step-up dialog retrying the same FormData, a wrong code, expiry redirect, inline field
  errors, ConfigForm from a schema, and en/hi content fields.

CI runs typecheck, lint, test and `npm run build -w @nutrix/admin` with the other workspaces.

## Local QA

Create staff with `npm run admin:create -- --email … --role … --dob YYYY-MM-DD --out FILE` in the backend. They enrol at
first sign-in. Keep test passwords and TOTP secrets out of the repo. The analytics overview needs roll-ups: run
`npm run analytics:backfill -- --from YYYY-MM-DD` in the backend if it's empty.
