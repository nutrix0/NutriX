/// <reference types="jest" />
import { clampQuantity, defaultServing, gramsFor, previewNutrients, servingOptions } from '../portions';
import type { FoodDetail } from '../types';
import { N } from './fixtures';

const item = {
  serving: { key: 'katori', label: '1 katori (150 g)', grams: 150 },
  perServing: N(180, 9, 24, 5),
};

describe('servingOptions', () => {
  it('falls back to the search result serving', () => {
    const opts = servingOptions(item as never);
    expect(opts).toEqual([
      { key: 'katori', label: '1 katori (150 g)', grams: 150, default: true, nutrients: N(180, 9, 24, 5) },
    ]);
  });

  it('uses every serving from the detail when loaded', () => {
    const detail = {
      servings: [
        { key: 'katori', label: '1 katori (150 g)', grams: 150, default: true, nutrients: N(180, 9, 24, 5) },
        { key: '100g', label: '100 g', grams: 100, default: false, nutrients: N(120, 6, 16, 3.3) },
      ],
    } as unknown as FoodDetail;
    const opts = servingOptions(item as never, detail);
    expect(opts.map((o) => o.key)).toEqual(['katori', '100g']);
    expect(defaultServing(opts)?.key).toBe('katori');
  });
});

describe('quantity maths', () => {
  const s = { key: 'katori', label: 'k', grams: 150, default: true, nutrients: N(180, 9, 24, 5) };

  it('clamps to 0.25 steps between 0.25 and 20', () => {
    expect(clampQuantity(0)).toBe(0.25);
    expect(clampQuantity(1.3)).toBe(1.25);
    expect(clampQuantity(1.4)).toBe(1.5);
    expect(clampQuantity(99)).toBe(20);
    expect(clampQuantity(Number.NaN)).toBe(1);
  });

  it('scales nutrition and grams live', () => {
    expect(previewNutrients(s, 1.5)).toMatchObject({ kcal: 270, proteinG: 13.5, carbsG: 36, fatG: 7.5 });
    expect(gramsFor(s, 0.5)).toBe(75);
  });

  it('keeps kcal hidden when the serving has none', () => {
    expect(previewNutrients({ ...s, nutrients: N(null, 9) }, 2).kcal).toBeNull();
  });
});
