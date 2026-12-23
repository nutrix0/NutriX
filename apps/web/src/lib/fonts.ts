import { Cormorant_Garamond, Manrope, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google';

/** Same families as the Android app. Devanagari fonts load only on pages that contain Hindi text. */
export const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});

export const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

export const notoSerifDeva = Noto_Serif_Devanagari({
  subsets: ['devanagari'],
  weight: ['600', '700'],
  variable: '--font-noto-serif-deva',
  display: 'swap',
  preload: false,
});

export const notoSansDeva = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-sans-deva',
  display: 'swap',
  preload: false,
});

export const fontVariables = [cormorant, manrope, notoSerifDeva, notoSansDeva].map((f) => f.variable).join(' ');
