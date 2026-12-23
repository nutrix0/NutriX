import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/** Largest text scale the layouts are designed and tested for (WCAG 1.4.4: text resizable to 200%). */
export const MAX_FONT_SCALE = 2;

/**
 * Browser text-size setting as a scale factor. Android and iOS scale text themselves (the system font size
 * setting, capped per Text by `maxFontSizeMultiplier`), but React Native Web sizes text in px, which ignores the
 * browser's "font size" preference. Reading the root element's font size (16 px by default) restores it.
 */
export function readWebFontScale(): number {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || typeof getComputedStyle !== 'function') return 1;
  const px = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return clampFontScale(Number.isFinite(px) ? px / 16 : 1);
}

export function clampFontScale(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 1) return 1;
  return Math.min(MAX_FONT_SCALE, Math.round(scale * 100) / 100);
}

/** Scale to apply to px font sizes: the browser's text size on web, 1 on native (the OS applies its own). */
export function useWebFontScale(): number {
  const [scale, setScale] = useState(readWebFontScale);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setScale(readWebFontScale());
    // There is no event for the font-size setting itself; it is re-read on resize/zoom and when the tab returns.
    update();
    window.addEventListener('resize', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return scale;
}

/**
 * Large text needs less enlargement to stay readable, and must still fit a phone width: like platform dynamic type,
 * the bigger the base size, the smaller its maximum multiplier. Used for native `maxFontSizeMultiplier` and for the
 * web scale alike, so both platforms grow text the same way.
 */
export function maxMultiplierFor(fontSize: number): number {
  if (fontSize >= 34) return 1.3;
  if (fontSize >= 26) return 1.5;
  if (fontSize >= 20) return 1.75;
  return MAX_FONT_SCALE;
}

/** Web scale for a given base size, capped like native. */
export function scaledSize(fontSize: number, scale: number, max = maxMultiplierFor(fontSize)): number {
  return fontSize * Math.min(scale, max);
}

/** Type roles multiplied by `scale` (line heights rounded so text never clips). */
export function scaleTypography<
  T extends Record<string, { fontSize: number; lineHeight: number; letterSpacing: number }>,
>(roles: T, scale: number): T {
  if (scale === 1) return roles;
  const out = {} as Record<string, { fontSize: number; lineHeight: number; letterSpacing: number }>;
  for (const [k, r] of Object.entries(roles)) {
    const factor = Math.min(scale, maxMultiplierFor(r.fontSize));
    out[k] = { ...r, fontSize: r.fontSize * factor, lineHeight: Math.ceil(r.lineHeight * factor) };
  }
  return out as T;
}

/**
 * Effective text scale on every platform, for layout that must grow with text (tab bar height, fixed rows):
 * the browser's text size on web, the system font scale (capped at MAX_FONT_SCALE) on native.
 */
export function useEffectiveTextScale(webScale: number): number {
  const { fontScale } = useWindowDimensions();
  return Platform.OS === 'web' ? webScale : Math.min(MAX_FONT_SCALE, Math.max(1, fontScale));
}
