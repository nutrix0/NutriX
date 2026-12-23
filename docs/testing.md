# Testing

| Layer                                            | Where                                                    | Runs                                               |
| ------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------- |
| Unit and component tests                         | `apps/*`, `packages/*` (`npm test`)                      | CI on every push                                   |
| Types, lint, format, API contract                | `npm run typecheck`, `lint`, `format:check`, `api:check` | CI on every push                                   |
| Backend unit, integration, load, chaos, security | the backend repo                                         | its own CI                                         |
| **End to end (browser)**                         | `e2e/` (Playwright)                                      | `.github/workflows/e2e.yml`: push to main, nightly |
| **End to end (Android)**                         | `apps/mobile/.maestro/` (Maestro)                        | by hand on an EAS dev build                        |

## End-to-end suite

```sh
npm run e2e            # start the stack, run every spec, tear the stack down
npm run e2e -- tests/admin.spec.ts --headed   # extra args go to Playwright
E2E_KEEP=1 npm run e2e # leave the stack running afterwards
npm run e2e:up         # just the stack (E2E_SKIP_BUILD=1 reuses the last builds: ~25 s)
npm run e2e:test       # specs against a running stack
npm run e2e:down       # stop processes, remove the containers and their volumes
```

Needs Docker (with compose), Node 22 and a checkout of the backend next to this repo
(`../NutriX_Backend`, or set `E2E_BACKEND_DIR`). Chromium: `npx playwright install --only-shell chromium`.

### The stack (isolated; nothing shared with development)

Compose project `nutrix-e2e`, everything on `127.0.0.1` ports 42xx:

| Service                              | Port                   | Notes                                                                         |
| ------------------------------------ | ---------------------- | ----------------------------------------------------------------------------- |
| API, worker                          | 4200                   | backend run with `tsx`; env built from scratch in `e2e/scripts/stack.mjs`     |
| Website (`next build && next start`) | 4201                   | build output in `.next-e2e`, so a running `next dev` is untouched             |
| Admin                                | 4202                   | same                                                                          |
| App web build (`expo export -p web`) | 4203                   | served statically with SPA fallback                                           |
| MongoDB 8 (single-node replica set)  | 4217                   | tmpfs; database `nutrix_e2e`. A replica set because the API uses transactions |
| Redis 7                              | 4279                   | key prefix `nxe2e`                                                            |
| Mailpit                              | 4225 SMTP, 4226 UI/API | open http://127.0.0.1:4226 to read the mail the tests send                    |

Safety rules built into the scripts:

- The backend never reads its `.env`. By default the scripts snapshot the backend's last commit
  (`git archive HEAD`) into `e2e/.stack/backend` and refuse to run if a `.env` appears there; all
  environment variables are passed explicitly. `assertIsolated` refuses any Mongo or Redis URL that
  is not the e2e containers, so the suite can't reach the Atlas development database.
- No AI key, no Razorpay keys (billing shows "not configured"; payments have unit and integration
  tests in the backend), push and ads off. JWT and encryption keys are generated per run.
- Mongo runs on tmpfs and `e2e:down` removes the volumes: every run starts empty, then runs the
  migrations and the content imports (exercises, foods and recipes, badges).
- Staff accounts are created with the backend's own bootstrap script (`scripts/admin-create.ts`).

Logs: `e2e/.stack/logs/` (api, worker, web, admin, app, build output). Reports:
`e2e/playwright-report/` (`npx playwright show-report e2e/playwright-report`).

### What the specs cover

- `web-public.spec.ts`: home, an exercise and a food page (with JSON-LD), the Hindi site, sitemap
  and robots, and deletion by email for someone without the app (Mailpit link, single use).
- `web-dashboard.spec.ts`: register (age gate and consent required) → onboarding → Today → water →
  meal plan regenerate → weight, sleep, steps on Progress → CSV and PDF downloads → privacy export
  (JSON with no password hash) → help ticket → Hindi → schedule deletion, sign in, keep the account.
  The website has no onboarding (it sends people to the app), so the spec onboards through the API.
- `admin.spec.ts`: bootstrap a super admin and a content manager → first sign-in in the UI
  (temporary password → own password → authenticator enrolment with codes computed from the key →
  recovery codes) → user search and PII reveal with step-up → suspend (the person sees the
  suspended message on the website) and lift → content four-eyes (the editor can't publish; an
  admin publishes; the public page changes through the revalidation webhook) → remote config change
  with step-up and rollback → reply to a ticket the person filed on the website, which they then see
  → audit hash chain verifies.
- `app.spec.ts` (Expo web build): sign in → start a workout → log sets → the connection drops
  (`context.setOffline`) → log more, finish: saved on the device → back online: it uploads by itself
  and the API has every set → food logged as planned → workout history.
- `a11y.spec.ts`: axe (WCAG 2.2 A/AA and best practice) on the key pages of all three apps; any
  serious or critical violation fails.

Step-up: sign-in counts as a fresh code for 5 minutes, so the admin spec ages the staff sessions in
the e2e database (`support/db.ts`) to make the console ask. TOTP codes come from
`support/totp.ts`, which never reuses a time step (the API rejects replays).

### Writing specs

- Use roles and labels (`getByRole`, `getByLabel`), as a screen reader would. If a control can't be
  found that way, fix the control.
- Each test creates its own people (`support/ids.ts` gives unique emails and a fake client IP, so
  rate limits don't collide); specs don't depend on each other except within a `serial` describe.
- Don't depend on the weekday (Today can be a rest day) or the time of day.
- `window.confirm` prompts: accept them with `page.once('dialog', …)`.

## Android (Maestro)

See `apps/mobile/.maestro/README.md`: signup → onboarding → plans → a workout with airplane mode in
the middle → logging → the Premium screen. They need an emulator or device and an EAS development
build, so they don't run in CI.

## CI

`.github/workflows/e2e.yml` checks out this repo and the public backend repo, installs both, installs
Chromium's headless shell (cached), and runs `npm run e2e`. Mongo, Redis and Mailpit come from
`e2e/docker-compose.yml` instead of `services:` because the Mongo replica set needs a start command,
which service containers can't take. On failure it uploads the HTML report, traces and the stack's
logs. Free on GitHub-hosted runners; about 10 minutes, capped at 25.
