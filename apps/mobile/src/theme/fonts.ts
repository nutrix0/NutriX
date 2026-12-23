import { CormorantGaramond_500Medium } from '@expo-google-fonts/cormorant-garamond/500Medium';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { NotoSerifDevanagari_600SemiBold } from '@expo-google-fonts/noto-serif-devanagari/600SemiBold';
import { NotoSerifDevanagari_700Bold } from '@expo-google-fonts/noto-serif-devanagari/700Bold';
import { SERIF_VARIANTS, type TextVariant } from './tokens';

/** Font files to load at start-up (only the weights we use, to keep the bundle small). */
export const FONT_MAP = {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
  NotoSerifDevanagari_600SemiBold,
  NotoSerifDevanagari_700Bold,
} as const;

type Weight = 400 | 500 | 600 | 700;
type Script = 'latin' | 'devanagari';

const FAMILIES: Record<Script, { serif: Record<Weight, string>; sans: Record<Weight, string> }> = {
  latin: {
    serif: {
      400: 'CormorantGaramond_500Medium',
      500: 'CormorantGaramond_500Medium',
      600: 'CormorantGaramond_600SemiBold',
      700: 'CormorantGaramond_700Bold',
    },
    sans: { 400: 'Manrope_400Regular', 500: 'Manrope_500Medium', 600: 'Manrope_600SemiBold', 700: 'Manrope_700Bold' },
  },
  devanagari: {
    serif: {
      400: 'NotoSerifDevanagari_600SemiBold',
      500: 'NotoSerifDevanagari_600SemiBold',
      600: 'NotoSerifDevanagari_600SemiBold',
      700: 'NotoSerifDevanagari_700Bold',
    },
    sans: {
      400: 'NotoSansDevanagari_400Regular',
      500: 'NotoSansDevanagari_500Medium',
      600: 'NotoSansDevanagari_600SemiBold',
      700: 'NotoSansDevanagari_700Bold',
    },
  },
};

/** Default weight per role. */
export const VARIANT_WEIGHT: Record<TextVariant, Weight> = {
  display: 600,
  title: 600,
  heading: 600,
  body: 400,
  label: 600,
  caption: 500,
  overline: 700,
};

/**
 * Devanagari glyphs sit taller than Cormorant's small x-height: serif sizes are scaled down so a
 * Hindi heading has the same visual weight as an English one.
 */
export const DEVANAGARI_SERIF_SCALE = 0.8;

const DEVANAGARI = /[\u0900-\u097F]/;
export const hasDevanagari = (text: string): boolean => DEVANAGARI.test(text);

export function toWeight(fontWeight: unknown): Weight | null {
  if (fontWeight === 'bold') return 700;
  if (fontWeight === 'normal') return 400;
  const n = Number(fontWeight);
  if (!Number.isFinite(n)) return null;
  if (n >= 700) return 700;
  if (n >= 600) return 600;
  if (n >= 500) return 500;
  return 400;
}

/** Resolves the loaded font family for a text role, weight and script. */
export function fontFamilyFor(variant: TextVariant, script: Script, weight?: Weight | null): string {
  const kind = SERIF_VARIANTS.includes(variant) ? 'serif' : 'sans';
  return FAMILIES[script][kind][weight ?? VARIANT_WEIGHT[variant]];
}
