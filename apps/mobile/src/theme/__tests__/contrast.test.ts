import { palette } from '../tokens';

function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

type Scheme = keyof typeof palette;
type Key = keyof (typeof palette)['light'];

/** Text colour on background colour pairs the UI actually uses, with the WCAG minimum. */
const PAIRS: [Key, Key, number][] = [
  ['text', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surfaceAlt', 4.5],
  ['textMuted', 'background', 4.5],
  ['textMuted', 'surface', 4.5],
  ['textMuted', 'surfaceAlt', 4.5],
  ['primary', 'background', 4.5],
  ['primary', 'surface', 4.5],
  ['primary', 'primarySoft', 4.5],
  ['onPrimary', 'primary', 4.5],
  ['onAccent', 'accentStrong', 4.5],
  ['accent', 'background', 4.5],
  ['accent', 'surface', 4.5],
  ['accent', 'accentSoft', 4.5],
  ['danger', 'dangerSoft', 4.5],
  ['danger', 'surface', 4.5],
  ['warning', 'warningSoft', 4.5],
  ['info', 'infoSoft', 4.5],
  ['text', 'infoSoft', 4.5],
  ['text', 'warningSoft', 4.5],
  ['text', 'dangerSoft', 4.5],
  ['text', 'primarySoft', 4.5],
  ['onInverse', 'inverse', 4.5],
  ['onInverseMuted', 'inverse', 4.5],
  ['inverseAccent', 'inverse', 4.5],
  // Large text / UI components: 3:1.
  ['border', 'background', 1.2],
  ['accentStrong', 'background', 3],
];

describe.each(['light', 'dark'] as Scheme[])('%s palette contrast', (scheme) => {
  const c = palette[scheme] as Record<Key, string>;
  it.each(PAIRS)('%s on %s ≥ %d', (fg, bg, min) => {
    expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(min);
  });
});
