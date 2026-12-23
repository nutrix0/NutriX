# Maestro flows (Android)

End-to-end flows on a real Android build: signup and onboarding, the plans, a workout with
airplane mode in the middle, logging, and the Premium screen. They don't run in CI (no Android
emulator there); the web build of the app is covered by Playwright in `e2e/`.

## Run them

1. Install Maestro (free): `curl -fsSL "https://get.maestro.mobile.dev" | bash`.
2. Build and install an EAS development build that points at a test API (never production):
   ```sh
   cd apps/mobile
   EXPO_PUBLIC_API_URL=https://<your test API> eas build --profile development --platform android
   # install the .apk on an emulator or device (adb install …), then start Metro:
   npx expo start --dev-client
   ```
   A local API also works from the Android emulator at `http://10.0.2.2:4200` (the e2e stack:
   `npm run e2e:up` in the repo root).
3. Run the flows in order, with a fresh email each time:
   ```sh
   maestro test -e EMAIL=qa.$(date +%s)@example.com -e PASSWORD='correct horse battery staple' apps/mobile/.maestro
   ```
   Or one flow: `maestro test apps/mobile/.maestro/03-workout.yaml`.

`03-workout.yaml` uses `setAirplaneMode`, which works on emulators; on some phones Android blocks
it, so toggle airplane mode by hand at that step. `05-subscribe.yaml` stops before buying.
