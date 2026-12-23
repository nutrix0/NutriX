import { Cormorant_Garamond, Manrope, Noto_Sans_Devanagari } from 'next/font/google';

/** The NutriX families. Devanagari loads for the Hindi fields in the content editor. */
export const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});
export const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });
export const notoSansDeva = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600'],
  variable: '--font-noto-sans-deva',
  display: 'swap',
  preload: false,
});
export const fontVariables = [cormorant, manrope, notoSansDeva].map((f) => f.variable).join(' ');
