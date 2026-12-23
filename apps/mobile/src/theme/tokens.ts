/** NutriX design tokens (v1). Green for health and progress, saffron for highlights. */
export const palette = {
  light: {
    background: '#F6F8F4',
    surface: '#FFFFFF',
    surfaceAlt: '#ECF2EC',
    text: '#15201A',
    textMuted: '#58685E',
    border: '#D9E2DA',
    primary: '#1D8656',
    primaryPressed: '#166B45',
    onPrimary: '#FFFFFF',
    primarySoft: '#DDF1E6',
    accent: '#E9801C',
    accentSoft: '#FDEBD9',
    danger: '#C2362B',
    dangerSoft: '#FBE3E1',
    warning: '#9A6A12',
    warningSoft: '#FBF0D7',
    info: '#2563A8',
    infoSoft: '#E0ECF9',
    overlay: 'rgba(10, 20, 14, 0.45)',
  },
  dark: {
    background: '#0D1310',
    surface: '#151D18',
    surfaceAlt: '#1D2821',
    text: '#E7EFE9',
    textMuted: '#9BAAA0',
    border: '#2A3830',
    primary: '#3CBF84',
    primaryPressed: '#2FA470',
    onPrimary: '#04140C',
    primarySoft: '#173B29',
    accent: '#F5A04D',
    accentSoft: '#3D2A15',
    danger: '#F0776C',
    dangerSoft: '#3E1C19',
    warning: '#E2B04A',
    warningSoft: '#3A2E14',
    info: '#76A9E8',
    infoSoft: '#172A40',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type ColorName = keyof (typeof palette)['light'];
export type Colors = Record<ColorName, string>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;
export type TextVariant = keyof typeof typography;

/** Minimum touch target (WCAG 2.2 target size, Android guidance 48dp). */
export const TOUCH_TARGET = 48;
