# NutriX: client apps

NutriX is an AI fitness and nutrition coach for India. This repository holds the user-facing apps
and the packages they share. The API lives in [NutriX_Backend](https://github.com/nutrix0/NutriX_Backend).

> **Status:** the Android app covers sign-in, onboarding, health screening, targets, workouts and
> nutrition (backend phases 2–5): offline workout logging, weekly Indian meal plans with swaps and a
> shopping list, and offline food and water logging. The website and admin dashboard come
> in later phases (see [the roadmap](docs/plan/08-roadmap.md)).

| Path             | What it is                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `apps/mobile`    | Android app (Expo, React Native, TypeScript). Also runs on the web for testing                |
| `packages/api`   | Typed API client generated from the backend's OpenAPI contract                                |
| `docs/plan`      | Product and technical plan: requirements, architecture, data, API, AI, safety, roadmap, risks |
| `docs/mobile.md` | How the app is built: navigation gate, sessions, offline sync, design system, builds          |

## Quick start

Requirements: Node 22.12 or later, and the backend running locally (`npm run dev` in NutriX_Backend).

```bash
npm install
npm run mobile:web     # http://localhost:8081
npm run mobile         # Expo dev server for an Android emulator or Expo Go
```

## Scripts

| Command                                           | What it does                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------- |
| `npm run mobile` / `npm run mobile:web`           | Start the app on Android (dev server) or the web                                  |
| `npm run api:sync`                                | Copy the backend's OpenAPI contract and regenerate `packages/api/src/schema.d.ts` |
| `npm run api:check`                               | Fail if the generated types don't match the contract                              |
| `npm run typecheck` / `npm run lint` / `npm test` | Checks across all workspaces                                                      |
| `npm run format` / `npm run format:check`         | Prettier                                                                          |

## Languages

English and Hindi, switchable at any time. The server also returns localized text. The Hindi
copy needs a native-speaker review before launch.

## Security

- No secrets live in this repo. `EXPO_PUBLIC_*` variables are bundled into the app, so never put
  secrets in them.
- The refresh token is kept in the Android Keystore (`expo-secure-store`), and the access token
  in memory only.
- CI runs a gitleaks secret scan on every push.
