/**
 * NutriX design tokens (v2, "editorial").
 *
 * Cream and ink surfaces, a deep forest green for health and primary actions, and brass for
 * highlights (records, streaks, badges). Headings use Cormorant Garamond, body text Manrope; Hindi
 * uses Noto Serif / Noto Sans Devanagari (see fonts.ts). Contrast of every pair used for text is
 * asserted by `src/theme/__tests__/contrast.test.ts`.
 */
export const palette = {
  light: {
    background: '#F5EFE3',
    surface: '#FFFCF5',
    surfaceAlt: '#EEE6D6',
    text: '#1B1E1B',
    textMuted: '#5B574E',
    border: '#DDD3C0',
    primary: '#1F4A37',
    primaryPressed: '#163728',
    onPrimary: '#FBF7EE',
    primarySoft: '#E1EADF',
    accent: '#865812',
    accentStrong: '#9A641A',
    onAccent: '#FFFBF2',
    accentSoft: '#F2E6CE',
    danger: '#A8321F',
    onDanger: '#FFFFFF',
    /** Off switch track and thumb: the track keeps 3:1 against the surface (WCAG 1.4.11). */
    switchOff: '#8F8673',
    switchThumbOff: '#FFFFFF',
    dangerSoft: '#F7E1DB',
    warning: '#7E5300',
    warningSoft: '#F5E9CC',
    info: '#2D5784',
    infoSoft: '#E1E9F2',
    /** "Feature" surfaces: deep forest-ink panels (hero cards, welcome). */
    inverse: '#16251D',
    onInverse: '#F4EDDF',
    onInverseMuted: '#BDB6A6',
    inverseAccent: '#D7A24E',
    overlay: 'rgba(20, 24, 20, 0.45)',
  },
  dark: {
    background: '#0E1310',
    surface: '#161D19',
    surfaceAlt: '#1E2721',
    text: '#EEE7D9',
    textMuted: '#ABA597',
    border: '#2E3832',
    primary: '#8FC3A5',
    primaryPressed: '#7AB394',
    onPrimary: '#0C1A12',
    primarySoft: '#1C3327',
    accent: '#D3A04F',
    accentStrong: '#C8923A',
    onAccent: '#1A1206',
    accentSoft: '#3A2C17',
    danger: '#F08F80',
    onDanger: '#2A0D08',
    switchOff: '#6B776F',
    switchThumbOff: '#D9D2C4',
    dangerSoft: '#3D1D18',
    warning: '#E5B95A',
    warningSoft: '#372B12',
    info: '#8DB5E3',
    infoSoft: '#16273A',
    inverse: '#1E3A2C',
    onInverse: '#F4EDDF',
    onInverseMuted: '#C2BCAD',
    inverseAccent: '#E2B260',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ColorName = keyof (typeof palette)['light'];
export type Colors = Record<ColorName, string>;

/**
 * Chart colours. The blue/orange pair is validated for colour-blind readers (lightness band, chroma, CVD and
 * normal-vision separation, ≥3:1 on the chart surface; dark steps chosen separately, not flipped): brass and forest
 * alone are too close for deuteranopes. `heat` is a one-hue sequential ramp (level 0–3) for the activity heatmap.
 * Text on charts always uses text tokens, never these.
 */
export const chart = {
  light: {
    series1: '#2F6DB5',
    series2: '#C8641E',
    grid: '#E3DACA',
    reference: '#5B574E',
    heat: ['#EEE6D6', '#BCD3EE', '#7EA9DB', '#2F6DB5'],
    /** Day numbers on each heat step. */
    heatInk: ['#1B1E1B', '#1B1E1B', '#1B1E1B', '#FFFFFF'],
  },
  dark: {
    series1: '#5E9AE0',
    series2: '#DB8340',
    grid: '#2E3832',
    reference: '#ABA597',
    heat: ['#1E2721', '#22405F', '#335F96', '#5E9AE0'],
    heatInk: ['#EEE7D9', '#EEE7D9', '#EEE7D9', '#0E1310'],
  },
} as const;
export type ChartColors = {
  series1: string;
  series2: string;
  grid: string;
  reference: string;
  heat: readonly [string, string, string, string];
  heatInk: readonly [string, string, string, string];
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 14, pill: 999 } as const;

/** Text roles. Families are resolved by `fonts.ts` per language; sizes are for Latin text. */
export const typography = {
  display: { fontSize: 38, lineHeight: 42, letterSpacing: -0.6 },
  title: { fontSize: 29, lineHeight: 33, letterSpacing: -0.3 },
  heading: { fontSize: 22, lineHeight: 27, letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 24, letterSpacing: 0 },
  label: { fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  caption: { fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  /** Small caps-style kicker above headings ("TODAY · WEEK 2"). */
  overline: { fontSize: 11, lineHeight: 14, letterSpacing: 1.6 },
} as const;
export type TextVariant = keyof typeof typography;

/** Serif roles (headings); the rest are sans. */
export const SERIF_VARIANTS: readonly TextVariant[] = ['display', 'title', 'heading'];

/** Subtle elevation for raised surfaces (cards on cream). */
export const elevation = {
  card: {
    shadowColor: '#3A2E1A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  none: {},
} as const;

/** Minimum touch target (WCAG 2.2 target size, Android guidance 48dp). */
export const TOUCH_TARGET = 48;

/** Web: content column width so desktop browsers show a phone-like layout. */
export const CONTENT_MAX_WIDTH = 480;
