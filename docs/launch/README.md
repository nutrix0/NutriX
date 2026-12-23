# Launch documents (Phase 11)

These documents prepare the Google Play launch and production hosting. They are drafts from the code as of `NutriX@cab998d` / `NutriX_Backend@90ba6d4`. Prices and Play rules were looked up on **2026-12-23**.

| Document                                                 | What it is                                                                                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [launch-checklist.md](launch-checklist.md)               | **Start here.** Everything only the owner can do: accounts, money, legal, expert reviews, security, submission, go-live                   |
| [hosting-cost-comparison.md](hosting-cost-comparison.md) | Provider prices per component (with sources) and three bundles (cheapest / recommended / scale) in ₹ and $                                |
| [play-store-listing.md](play-store-listing.md)           | Title, short and full descriptions in English and Hindi, category, graphics and screenshot plan                                           |
| [play-data-safety.md](play-data-safety.md)               | Data Safety form answers per data type, including what the AdMob SDK collects and what's kept after deletion                              |
| [play-declarations.md](play-declarations.md)             | App content declarations: ads, content rating, target audience 18+, health apps, account deletion, Health Connect (not used), permissions |
| [closed-testing-plan.md](closed-testing-plan.md)         | 12-testers-for-14-days rule, tracks, recruiting, feedback, Android vitals gates, staged rollout                                           |

## Honesty rules for everything public

- **AI is off.** No store text, screenshot or ad may promise the AI coach, AI plans or AI analysis until it's switched on.
- **Premium today removes ads.** Anything else is labelled "when it launches".
- **No Health Connect, no photo food logging, no wearables.** Steps are entered by hand.
- **Not a medical device.** Use the disclaimer wording from play-declarations.md §11 everywhere.

## Known gaps that block submission

1. The privacy notice is still a draft and is missing ads, payments, push, progress data and retention, plus a Grievance Officer.
2. The clinician has not yet signed off the safety rules.
3. Production AdMob, Play service account and domain are not set up yet.
4. The merged Android manifest hasn't been checked (there's no Android SDK on the dev machine).
