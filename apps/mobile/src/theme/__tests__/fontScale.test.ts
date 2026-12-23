import { clampFontScale, maxMultiplierFor, MAX_FONT_SCALE, scaledSize, scaleTypography } from '../fontScale';
import { typography } from '../tokens';

describe('text scaling', () => {
  it('clamps the browser text size to 1–2×', () => {
    expect(clampFontScale(0.8)).toBe(1);
    expect(clampFontScale(Number.NaN)).toBe(1);
    expect(clampFontScale(1.25)).toBe(1.25);
    expect(clampFontScale(3)).toBe(MAX_FONT_SCALE);
  });

  it('lets body text reach 200% and grows big headings less', () => {
    expect(maxMultiplierFor(typography.body.fontSize)).toBe(2);
    expect(maxMultiplierFor(typography.caption.fontSize)).toBe(2);
    expect(maxMultiplierFor(typography.heading.fontSize)).toBe(1.75);
    expect(maxMultiplierFor(typography.title.fontSize)).toBe(1.5);
    expect(maxMultiplierFor(typography.display.fontSize)).toBe(1.3);
  });

  it('caps the web scale like native maxFontSizeMultiplier', () => {
    expect(scaledSize(16, 2)).toBe(32);
    expect(scaledSize(38, 2)).toBeCloseTo(49.4);
    expect(scaledSize(16, 2, 1.25)).toBe(20);
    expect(scaledSize(16, 1)).toBe(16);
  });

  it('scales every role and rounds line heights up so text never clips', () => {
    expect(scaleTypography(typography, 1)).toBe(typography);
    const big = scaleTypography(typography, 2);
    for (const k of Object.keys(typography) as (keyof typeof typography)[]) {
      expect(big[k].fontSize).toBeGreaterThan(typography[k].fontSize);
      expect(big[k].lineHeight).toBeGreaterThanOrEqual(big[k].fontSize);
      expect(Number.isInteger(big[k].lineHeight)).toBe(true);
    }
    expect(big.body.fontSize).toBe(32);
    expect(big.display.fontSize).toBeCloseTo(38 * 1.3);
  });
});
