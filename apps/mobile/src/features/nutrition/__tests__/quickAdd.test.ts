/// <reference types="jest" />
import { EMPTY_QUICK_ADD, parseAmount, validateQuickAdd } from '../quickAdd';

const draft = (o: Partial<typeof EMPTY_QUICK_ADD>) => ({ ...EMPTY_QUICK_ADD, ...o });

describe('parseAmount', () => {
  it('accepts dots and commas, blanks are null', () => {
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('12,5')).toBe(12.5);
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('abc')).toBe('invalid');
  });
});

describe('validateQuickAdd', () => {
  it('needs a name and calories', () => {
    const r = validateQuickAdd(EMPTY_QUICK_ADD);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.name?.code).toBe('required');
      expect(r.errors.kcal?.code).toBe('required');
    }
  });

  it('accepts calories alone; macros default to 0', () => {
    const r = validateQuickAdd(draft({ name: ' Samosa ', kcal: '260' }));
    expect(r).toEqual({ ok: true, values: { name: 'Samosa', kcal: 260, proteinG: 0, carbsG: 0, fatG: 0 } });
  });

  it('rejects non-numbers and negatives', () => {
    const r = validateQuickAdd(draft({ name: 'x', kcal: 'lots', proteinG: '-1' }));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.kcal?.code).toBe('notNumber');
      expect(r.errors.proteinG?.code).toBe('negative');
    }
  });

  it('caps one entry at 3000 kcal, counting the quantity', () => {
    expect(validateQuickAdd(draft({ name: 'x', kcal: '3001' })).ok).toBe(false);
    expect(validateQuickAdd(draft({ name: 'x', kcal: '1600' }), 2).ok).toBe(false);
    expect(validateQuickAdd(draft({ name: 'x', kcal: '1500' }), 2).ok).toBe(true);
  });

  it('checks calories against protein/carbs/fat (Atwater) within max(25 kcal, 25 %)', () => {
    // 10·4 + 30·4 + 10·9 = 250 kcal
    const macros = { proteinG: '10', carbsG: '30', fatG: '10' };
    expect(validateQuickAdd(draft({ name: 'x', kcal: '250', ...macros })).ok).toBe(true);
    expect(validateQuickAdd(draft({ name: 'x', kcal: '310', ...macros })).ok).toBe(true);
    const r = validateQuickAdd(draft({ name: 'x', kcal: '400', ...macros }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.kcal).toMatchObject({ code: 'mismatch', expected: 250 });
    // Small entries get the 25 kcal floor.
    expect(validateQuickAdd(draft({ name: 'x', kcal: '25', proteinG: '1' })).ok).toBe(true);
  });

  it('limits the name length', () => {
    const r = validateQuickAdd(draft({ name: 'a'.repeat(81), kcal: '100' }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.name?.code).toBe('tooLong');
  });
});
