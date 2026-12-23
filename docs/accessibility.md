# Android app accessibility audit (Phase 8)

Target: WCAG 2.2 AA, plus Android's guidance (48 dp targets, TalkBack). Audited on 23 Dec 2026 against every
screen in `apps/mobile/src/app`. The web build was checked in Chromium with the browser text size at 100% and
200%, in light and dark. TalkBack itself still needs a pass on a real phone before launch (see "Still to do").

Key: ✅ meets it · 🔧 fixed in this pass · ⚠️ open

## Checklist

### Perceivable

| Check                                                                      | Result                                                                                                                                                                           |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text contrast ≥ 4.5:1 for every text/background token pair, light and dark | ✅ `src/theme/__tests__/contrast.test.ts`. 🔧 Pairs added: warning/info on surfaces, muted text on tinted panels, danger on background                                           |
| Text on the danger button                                                  | 🔧 It was white on the dark theme's light salmon (≈2.3:1). Now it uses a new `onDanger` token, tested ≥ 4.5:1                                                                    |
| UI components and graphics ≥ 3:1                                           | ✅ Chart series and reference lines (tested). 🔧 Off switches had a track at about 1.2:1 on dark cards, so they were invisible. Now they use the `switchOff` token, tested ≥ 3:1 |
| Colour never the only signal                                               | ✅ Unread notifications have a dot and "Unread" in the label. Chart series have a legend and table. Errors have text                                                             |
| Text resizable to 200% without loss (1.4.4)                                | 🔧 See [Text size](#text-size)                                                                                                                                                   |
| Charts have text alternatives                                              | ✅ Each chart has an `accessibilityLabel` summary and a "Show as table" toggle. 🔧 The toggle now reports `expanded`                                                             |
| Images of text                                                             | ✅ None. The wordmark is live text                                                                                                                                               |

### Operable

| Check                                          | Result                                                                                                                                                                                                                                  |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Touch targets ≥ 48 dp                          | 🔧 Several targets were below 48 dp. Details in [Touch targets](#touch-targets). ✅ Everything else was already at least 48 dp                                                                                                          |
| Every control has a role, label and state      | ✅ A script lists every `Pressable` and checks for a role and label. Labels without a role came from the visible text. 🔧 Password reveal now says "Show: Password", not just "Show". 🔧 "Show as table" now reports its expanded state |
| Focus and reading order                        | ✅ The visual order matches the source order on every screen. No absolute-positioned controls. Headers come before content, and the footer actions (Save, Finish) come last                                                             |
| No time limits                                 | ✅ The rest timer is informational only. A delete-account code shows when it expires, and a new one can be sent at any time                                                                                                             |
| Motion can be turned off (2.3.3)               | ✅ Press scale and bar fills skip animation when `useReducedMotion()` is on. Entering animations follow the system setting (Reanimated `ReduceMotion.System`)                                                                           |
| Pagination usable without scrolling to the end | ✅ The inbox and workout history load more on scroll and also have a "Load more" button                                                                                                                                                 |

### Understandable

| Check                                        | Result                                                                                                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Errors identified in text, next to the field | ✅ `TextField` and `Checkbox` errors use live regions. The delete-account flow shows a wrong password or code under the field                                                              |
| Results of actions announced (4.1.3)         | 🔧 See [Announcements](#announcements)                                                                                                                                                     |
| Language of content                          | ✅ Hindi text uses Noto Devanagari fonts. Server text follows `Accept-Language`                                                                                                            |
| Destructive actions need confirmation        | ✅ Discarding a workout and withdrawing consent each need a confirm step. Deleting the account needs the password (or a code) and an "I understand" tick, and can be cancelled for 30 days |

### Robust

| Check                       | Result                                                                             |
| --------------------------- | ---------------------------------------------------------------------------------- |
| Headings exposed as headers | ✅ Serif roles (`display`, `title`, `heading`) get `accessibilityRole="header"`    |
| Choice groups               | ✅ `Chips` act as a radiogroup (with radios) or as checkboxes. RPE is a radiogroup |
| Progress bars               | ✅ They use `progressbar` with min, max and now                                    |

## Fixes in detail

### Text size

- **Native.** `Text` now allows the system font scale up to 2× for body and caption text, instead of the earlier 1.6× cap.
  - Larger roles grow less: headings 1.75×, titles 1.5×, display 1.3×. This follows platform dynamic type, so big headings still fit a phone width.
  - The NutriX wordmark keeps its size, because it is a logo.
- **Web.** React Native Web sizes text in px, so it ignored the browser's font-size setting.
  - `ThemeProvider` now reads the root font size (`useWebFontScale`) and applies the same per-size caps.
- **Layouts that clipped or broke words at 200%, now fixed:**
  - The Today and Targets metric tiles used to break mid-word ("Calori/es", "Protei/n"). Tile rows now wrap and each tile has a minimum width that grows with the text size.
  - Progress stat tiles ("LATES/T") are fixed the same way.
  - The five Progress shortcuts were truncated ("Wei…") and now wrap onto two rows.
  - On the welcome screen, the numbered points broke ("0/1") and the wordmark split ("Nutri/X").
  - The tab bar now grows taller with the text. Tab labels grow up to 1.35×, since five labels share the bar and each screen title repeats its label.
  - Chart axis labels grow up to 1.25× within widened padding. The data table under each chart scales fully, as an equivalent alternative.

### Touch targets

| Control                 | Before | After                   |
| ----------------------- | ------ | ----------------------- |
| Small buttons           | 40 dp  | 48 dp through `hitSlop` |
| Chips                   | 44 dp  | 48 dp through `hitSlop` |
| Workout exercise rows   | 44 dp  | 48 dp                   |
| Meal "Swap" buttons     | 44 dp  | 48 dp                   |
| Session exercise chips  | 44 dp  | 48 dp                   |
| RPE buttons             | 40 dp  | 48 dp through `hitSlop` |
| Welcome language switch | 36 dp  | 48 dp through `hitSlop` |
| "Show as table"         | 26 dp  | 48 dp                   |

### Announcements

- `announce()` (`src/lib/announce.ts`) speaks a message without moving focus. Android uses TalkBack's `announceForAccessibility`; the web uses one hidden `aria-live="polite"` region.
- Messages announced:
  - success and danger `Notice`s, when they appear;
  - `ErrorState` messages;
  - water added;
  - meal logged as planned;
  - set completed;
  - deletion cancelled.
- The haptic helper `tap(kind, message)` triggers the vibration and the announcement together.

### Dark mode

- Every screen was screenshotted in dark mode.
- Three fixes:
  - the danger button text;
  - the off switches;
  - stack headers, which showed the raw route name (for example `workout/day`) while a screen loaded. They are now blank until the screen sets its title.
- No hard-coded colours remain on themed surfaces. The remaining `rgba` values are on the dark "feature" panels, which look the same in both themes.

## Still to do

- ⚠️ **TalkBack pass on a real Android phone.** Swipe order, custom actions on set rows, and announcements while the keyboard is open. This needs a device or emulator build, which isn't possible in this environment.
- ⚠️ **Contrast audit of web focus rings and the web `Switch`.** The web `Switch` renders smaller than the 48 px row; the row itself is the target.
- ⚠️ **Hindi at 200% text.** Checked on a few screens only. Hindi line heights are larger, so it needs a full pass with a native speaker.
