import { chart, palette } from '../tokens';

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
  ['danger', 'background', 4.5],
  ['onDanger', 'danger', 4.5],
  ['warning', 'warningSoft', 4.5],
  ['info', 'infoSoft', 4.5],
  ['text', 'infoSoft', 4.5],
  ['text', 'warningSoft', 4.5],
  ['text', 'dangerSoft', 4.5],
  ['text', 'primarySoft', 4.5],
  ['warning', 'surface', 4.5],
  ['warning', 'background', 4.5],
  ['info', 'surface', 4.5],
  ['info', 'background', 4.5],
  ['text', 'accentSoft', 4.5],
  ['textMuted', 'primarySoft', 4.5],
  ['textMuted', 'accentSoft', 4.5],
  ['textMuted', 'infoSoft', 4.5],
  ['primary', 'surfaceAlt', 4.5],
  ['onInverse', 'inverse', 4.5],
  ['onInverseMuted', 'inverse', 4.5],
  ['inverseAccent', 'inverse', 4.5],
  // Large text / UI components: 3:1.
  ['border', 'background', 1.2],
  ['accentStrong', 'background', 3],
  // Switches: the track (on and off) stands out from the card it sits on.
  ['switchOff', 'surface', 3],
  ['primary', 'surface', 3],
];

describe.each(['light', 'dark'] as Scheme[])('%s palette contrast', (scheme) => {
  const c = palette[scheme] as Record<Key, string>;
  it.each(PAIRS)('%s on %s ≥ %d', (fg, bg, min) => {
    expect(contrast(c[fg], c[bg])).toBeGreaterThanOrEqual(min);
  });
});

describe.each(['light', 'dark'] as Scheme[])('%s chart colours', (scheme) => {
  const c = palette[scheme];
  const k = chart[scheme];
  it.each(['series1', 'series2'] as const)('%s ≥ 3:1 on surface and background (graphical object)', (s) => {
    expect(contrast(k[s], c.surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(k[s], c.background)).toBeGreaterThanOrEqual(3);
  });
  it('reference lines ≥ 3:1 on surface', () => {
    expect(contrast(k.reference, c.surface)).toBeGreaterThanOrEqual(3);
  });
  it('heat ramp gets steadily more contrast against the surface', () => {
    const steps = k.heat.map((h) => contrast(h, c.surface));
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
    expect(steps[3]!).toBeGreaterThanOrEqual(3);
  });
  it.each([0, 1, 2, 3])('day numbers on heat step %d ≥ 4.5:1', (i) => {
    expect(contrast(k.heatInk[i]!, k.heat[i]!)).toBeGreaterThanOrEqual(4.5);
  });
});
