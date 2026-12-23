# Google Play declarations (App content): draft answers

Every Play Console "App content" section, with answers taken from the code as of `NutriX@cab998d` / `NutriX_Backend@90ba6d4`.

Items marked ⚠️ need your decision, counsel's review, or a check on the release build.

## 1. Privacy policy

- **URL:** `[PRIVACY_URL]`, the website page that serves `GET /v1/legal/privacy-notice`. It must be public, must not be a PDF download or behind sign-in, and must name NutriX.
- ⚠️ **Not ready yet.** The current version is `2026-12-22-draft` and is marked "DRAFT for legal review".
  - It is missing ads, payments, push, progress data, support, the deletion grace period and retention, and a Grievance Officer. Details are in [play-data-safety.md → Open items](play-data-safety.md#open-items-before-you-submit).
  - It has no Hindi version.
  - Publish an in-force version first.

## 2. App access

Reviewers need to sign in.

- Provide a **review account** (email and password) that has finished onboarding and has some data: a workout plan, logs and a weight trend.
- Its onboarding should **not** include health conditions, so the review sees standard plans.
- Don't reuse a staff account. Staff accounts need TOTP and are useless to reviewers.
- Add the instruction: "Premium can be tested with a Play license-tester account; ads are Google test ads in internal builds."

## 3. Ads

**Does your app contain ads? Yes.**

- **What runs:** AdMob banners on Today, Progress and Diet lists, for free users only. The server controls the allowed screens (`GET /v1/ads/config`).
- **Where ads never appear:** during workouts, onboarding, health questions, the coach or privacy screens, and never for Premium users.
- **Consent:** Google's UMP consent form is shown before the first ad request.
- **Personalisation:** ads are non-personalised only.
- **Rewarded ads:** they exist in code but are disabled. Interstitials are not used.
- ⚠️ **Release build:** set the real AdMob app id via `ADMOB_ANDROID_APP_ID`, and the real unit ids in backend env. `app.json` currently ships Google's **test** app id `ca-app-pub-3940256099942544~3347511713`. A production build with test ids shows no real ads; a build with real ids before AdMob approval can trigger invalid-traffic flags.

## 4. Content rating (IARC questionnaire)

**Category:** "Utility, Productivity, Communication, or Other" fits best. There is no "Health" category in IARC; health and fitness apps generally use the utility/other category. ⚠️ Pick what the questionnaire offers on the day.

| Question area                                     | Answer                    | Why                                                                                                                                                                              |
| ------------------------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Violence, blood, gore                             | No                        |                                                                                                                                                                                  |
| Sexual content, nudity                            | No                        | Exercise images/form cues only (no media shipped yet)                                                                                                                            |
| Profanity / crude humour                          | No                        |                                                                                                                                                                                  |
| Controlled substances (drugs, alcohol, tobacco)   | **No**                    | Checked 2026-12-23: the 252 foods and 187 recipes contain no alcoholic drinks or tobacco (the only match for "beer" is _beerakaya_, ridge gourd). Re-check if the CMS adds items |
| Gambling / simulated gambling                     | No                        |                                                                                                                                                                                  |
| Fear / horror                                     | No                        |                                                                                                                                                                                  |
| User-generated content shared with other users    | **No**                    | Users can't see or message each other. Support tickets go only to NutriX staff                                                                                                   |
| Users can interact or communicate with each other | No                        |                                                                                                                                                                                  |
| Shares user's current location with other users   | No                        |                                                                                                                                                                                  |
| Allows purchase of digital goods                  | **Yes**                   | Premium subscription through Google Play Billing                                                                                                                                 |
| Unrestricted internet access (browser)            | No                        |                                                                                                                                                                                  |
| Ads                                               | Yes (also declared above) |                                                                                                                                                                                  |

Expected outcome: rated for all ages / Everyone (IARC 3+). The **target audience setting (18+)**, not the rating, is what restricts the app to adults.

## 5. Target audience and content

- **Target age groups:** **18 and over** only. Don't tick any under-18 band.
- **Why:** the app gives calorie targets and exercise plans to adults only. Registration requires a date of birth, refuses anyone under 18 with `AGE_RESTRICTED`, and the terms say 18+. The privacy notice (section 7) says accounts found to belong to under-18s are deleted.
- **Appeals to children?** No: no cartoon characters, games or child-oriented design.
- **Families policy:** not applicable, since the app is not in the Families programme.
- Ads use `tagForUnderAgeOfConsent: false`, which is consistent with 18+.

## 6. News app

No.

## 7. COVID-19 contact tracing / status

No.

## 8. Data safety

See [play-data-safety.md](play-data-safety.md).

## 9. Government apps

No.

## 10. Financial features

**None.** The app offers none of: banking, loans, payments to others, crypto, trading or insurance. Buying the Premium subscription through Play Billing is not a "financial feature".

## 11. Health apps declaration

Play requires **every** app to complete this declaration, including apps without health features. Health and fitness apps also need a privacy policy link in the app and in Play Console. Sources:

- [Play Console Help: Health apps declaration (14738291)](https://support.google.com/googleplay/android-developer/answer/14738291)
- [Health Content and Services policy (13996367)](https://support.google.com/googleplay/android-developer/answer/13996367)

Both retrieved 2026-12-23.

**Health features to select** (Play's categories; pick the closest wording on the form):

| Feature                                                   | Select? | What NutriX does                                                                                                                                                                                                                                       |
| --------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Activity and fitness                                      | **Yes** | Workout plans, guided sessions, set logging, step logging (manual)                                                                                                                                                                                     |
| Nutrition and weight management                           | **Yes** | Calorie and protein targets, meal plans, food and water logging, weight trend                                                                                                                                                                          |
| Sleep management                                          | **Yes** | Sleep logging (hours, quality, bed/wake times) and summaries. ⚠️ Select it if the form lists sleep separately                                                                                                                                          |
| Stress management / mental health                         | No      | NutriX has a deterministic safety screen. If self-harm language were entered in the coach (currently off), it shows helplines (Tele-MANAS 14416, emergency 112). This is a safety net, not a mental-health feature. ⚠️ Revisit when the coach launches |
| Medical / clinical, medical device (diagnosis, treatment) | **No**  | Not a medical device; no diagnosis or treatment. The safety rules only make plans more conservative and suggest seeing a doctor                                                                                                                        |
| Disease prevention and public health                      | No      |                                                                                                                                                                                                                                                        |
| Health research                                           | No      |                                                                                                                                                                                                                                                        |
| Connects to external hardware/sensors                     | No      | No wearables. Steps are entered manually                                                                                                                                                                                                               |
| Health Connect                                            | **No**  | See §13                                                                                                                                                                                                                                                |

**Medical disclaimer.** It is already in the app (`health-disclaimer` legal document, linked during onboarding and from Profile → Legal) and in the store description:

> NutriX is a wellness app for adults (18+). It is not a medical device and does not diagnose, treat or prevent any condition. If you have a medical condition, are pregnant, or take medication, talk to your doctor before starting a new exercise or diet plan. In an emergency, call 112.

⚠️ **Clinician sign-off on the safety rules** (`docs/safety-rules.md`) is still pending. It isn't required by Play, but you need it before you make any safety-related claim.

## 12. Account deletion

Play requires an in-app path **and** a web link for any app that allows account creation ([Play help 13327111](https://support.google.com/googleplay/android-developer/answer/13327111), retrieved 2026-12-23).

| Requirement                                | NutriX                                                                                                                                                                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In-app deletion                            | Profile → Privacy & legal → **Delete account**. It needs the password, or an emailed code for Google-only accounts, then schedules erasure in 30 days, signs out every device, and can be cancelled by signing in. API: `POST /v1/privacy/deletion` |
| Web link (entered in the Data safety form) | `[WEBSITE]/delete-account`: enter your email and get a single-use 24 h link; confirm at `/delete-account/confirm`. API: `POST /v1/public/deletion-requests`, `/confirm`. It never reveals whether an account exists                                 |
| Associated data deleted                    | Yes. A daily job erases every collection holding user data (registry test enforces it), crypto-shreds the user key and deletes the user                                                                                                             |
| Retained data disclosed                    | Payments (tax), proof-of-erasure hashes, redacted audit entries and backups. See [play-data-safety.md §4](play-data-safety.md#section-4-what-is-kept-after-deletion-disclose-in-the-privacy-notice). ⚠️ The privacy notice must say this            |
| Subscription note                          | The deletion screen tells users to cancel a Google Play subscription in Play; deleting the account doesn't stop Play billing                                                                                                                        |

## 13. Health Connect

**Not used.** The app has no Health Connect dependency and requests no `android.permission.health.*` permissions.

- The backend already accepts a `health_connect` source for daily steps, and the steps screen labels such rows "from Health Connect". This is groundwork for later; today all steps are entered by hand.
- **Don't declare Health Connect data types.** If the integration is added later, it needs:
  - the Health Connect permissions declaration and data-type justifications;
  - a privacy policy update;
  - a new Health apps declaration;
  - Data Safety updates.

## 14. Permissions and their justification

Permissions come from Expo and these plugins: `expo-image-picker`, `expo-notifications`, `expo-iap`, `react-native-google-mobile-ads`, `expo-haptics` and `expo-file-system`.

⚠️ **Check the merged manifest of the release AAB before submission** with `bundletool dump manifest --bundle app.aab`. Library manifests add permissions, and this list comes from reading the plugin sources, not from a built AAB, because there's no Android SDK on the dev machine.

| Permission                                    | Comes from                                    | Needed?                      | Justification for Play / the user                                                                                                                                                                                                                      |
| --------------------------------------------- | --------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `INTERNET`                                    | Expo / React Native                           | Yes                          | Sync with the NutriX server                                                                                                                                                                                                                            |
| `ACCESS_NETWORK_STATE`                        | Mobile Ads SDK, RN                            | Yes                          | Know when the phone is offline so logs queue and sync later                                                                                                                                                                                            |
| `CAMERA`                                      | `expo-image-picker`                           | Yes (on use only)            | "NutriX uses the camera only when you take a progress photo. Photos stay on this phone." Asked at the moment the user taps "Take photo"                                                                                                                |
| `READ_EXTERNAL_STORAGE` / `READ_MEDIA_IMAGES` | `expo-image-picker`, `expo-file-system`       | Android ≤ 12 only            | Pick an existing progress photo. Android 13+ uses the system photo picker, with no broad media permission. ⚠️ Consider `maxSdkVersion` or blocking it on newer APIs                                                                                    |
| `WRITE_EXTERNAL_STORAGE`                      | `expo-image-picker`, `expo-file-system`       | **No**                       | Photos are stored in app-private storage, which needs no permission. Blocked in `android.blockedPermissions` (app.json)                                                                                                                                |
| `RECORD_AUDIO`                                | `expo-image-picker` (video)                   | **No**                       | Already blocked: `microphonePermission: false`                                                                                                                                                                                                         |
| `POST_NOTIFICATIONS` (Android 13+)            | `expo-notifications`                          | Yes (on opt-in only)         | Requested only when the user turns on a reminder category, never at launch                                                                                                                                                                             |
| `RECEIVE_BOOT_COMPLETED`                      | `expo-notifications`                          | Probably not                 | Used for re-scheduling _local_ notifications after reboot. NutriX reminders are server-sent push, not local schedules. Nothing schedules local notifications, so it is blocked in `android.blockedPermissions`                                         |
| `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`    | Not in the plugin manifest (only in its docs) | **No**                       | `USE_EXACT_ALARM` is restricted by Play to alarm/calendar apps. Make sure neither appears in the merged manifest                                                                                                                                       |
| `VIBRATE`                                     | `expo-haptics`, notifications                 | Yes                          | Haptic feedback on set completion and saves; notification vibration                                                                                                                                                                                    |
| `WAKE_LOCK`                                   | Mobile Ads SDK / notifications                | Yes (library)                | Required by the libraries for background delivery                                                                                                                                                                                                      |
| `com.android.vending.BILLING`                 | `expo-iap`                                    | Yes                          | Google Play subscriptions                                                                                                                                                                                                                              |
| `com.google.android.gms.permission.AD_ID`     | Mobile Ads SDK (play-services-ads)            | Yes, while ads use the ad ID | Declare "Yes, uses advertising ID" in the **Advertising ID** declaration: purpose **Advertising or marketing**, plus **Analytics** and **Fraud prevention** as Google lists them. ⚠️ If you remove this permission, answer "No" and update Data Safety |
| `SYSTEM_ALERT_WINDOW`                         | Debug/dev builds only                         | **No** in release            | Blocked in `android.blockedPermissions`; check the release manifest after the first EAS build                                                                                                                                                          |

**Advertising ID declaration (separate form):** "Does your app use advertising ID? **Yes**", with the purposes above. This is consistent with the AdMob SDK collecting it.

## 15. Other policy points to check before release

- **Payments policy.** Android users buy Premium **only** through Google Play Billing. The app never links to the web pricing or the Razorpay checkout, as implemented in M9. A user who subscribed on the website sees "Manage this subscription on the NutriX website"; that's allowed because nothing is sold there in the app. ⚠️ Have counsel or Play support confirm this wording under the current Indian billing rules.
- **Subscriptions policy.** The paywall shows the price, the billing period and how to cancel, and Premium benefits are honest ("coming later" items labelled).
- **Misleading claims.** No "lose X kg in Y days", no medical claims, no fake ratings. Calorie numbers show their uncertainty and source.
- **User data.** A prominent in-app disclosure is shown before collecting health answers (separate consent screen), satisfying Play's prominent-disclosure rule for sensitive data.
