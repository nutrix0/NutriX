/// <reference types="jest" />
import {
  addNutrients,
  approxKcal,
  formatGrams,
  formatQuantity,
  fraction,
  roundNutrients,
  scaleNutrients,
  withDisplay,
} from '../format';
import { portionText, shoppingAmount, slotForHour } from '../labels';
import { N } from './fixtures';

describe('approxKcal', () => {
  it('shows the estimate with its uncertainty', () => {
    expect(approxKcal(1240, 12)).toBe('≈ 1,240 ± 12%');
  });
  it('is null when calories are hidden', () => {
    expect(approxKcal(null, 12)).toBeNull();
  });
  it('shows a bare 0 with nothing logged', () => {
    expect(approxKcal(0, 0)).toBe('0');
  });
  it('uses Indian digit grouping', () => {
    expect(approxKcal(123456, 5)).toBe('≈ 1,23,456 ± 5%');
  });
});

describe('number formatting', () => {
  it('keeps one decimal for small gram values', () => {
    expect(formatGrams(4.26)).toBe('4.3');
    expect(formatGrams(42.6)).toBe('43');
    expect(formatQuantity(1.5)).toBe('1.5');
    expect(formatQuantity(0.25)).toBe('0.25');
  });
  it('clamps progress fractions', () => {
    expect(fraction(50, 100)).toBe(0.5);
    expect(fraction(150, 100)).toBe(1);
    expect(fraction(10, 0)).toBe(1); // no target counts as met
  });
});

describe('nutrient maths', () => {
  it('scales and adds; a hidden kcal stays hidden', () => {
    expect(scaleNutrients(N(100, 5, 10, 2), 1.5)).toMatchObject({ kcal: 150, proteinG: 7.5, carbsG: 15, fatG: 3 });
    expect(addNutrients(N(100, 5), N(50, 1))).toMatchObject({ kcal: 150, proteinG: 6 });
    expect(addNutrients(N(null, 5), N(50, 1)).kcal).toBeNull();
    expect(scaleNutrients(N(null, 5), 2)).toMatchObject({ kcal: null, proteinG: 10 });
  });
  it('rounds for display', () => {
    expect(roundNutrients(N(100.44, 5.55)).kcal).toBe(100);
    expect(roundNutrients(N(100.44, 5.55)).proteinG).toBe(5.6);
  });
  it('withDisplay drops kcal when hidden', () => {
    expect(withDisplay(N(100, 5), false).kcal).toBeNull();
    expect(withDisplay(N(100, 5), true).kcal).toBe(100);
  });
});

describe('labels', () => {
  it('describes portions', () => {
    expect(portionText(1, '1 katori (150 g)', 'en')).toBe('1 katori (150 g)');
    expect(portionText(1.5, '1 katori (150 g)', 'en')).toBe('1.5 × 1 katori (150 g)');
    expect(portionText(1, null, 'en')).toBe('');
  });
  it('formats shopping amounts', () => {
    expect(shoppingAmount(750, 'en')).toBe('750 g');
    expect(shoppingAmount(1234, 'en')).toBe('1.2 kg');
  });
  it('picks a meal slot from the time, using the user slots', () => {
    const all = ['breakfast', 'mid_morning', 'lunch', 'evening_snack', 'dinner', 'bedtime'] as const;
    expect(slotForHour(8, all)).toBe('breakfast');
    expect(slotForHour(13, all)).toBe('lunch');
    expect(slotForHour(20, all)).toBe('dinner');
    expect(slotForHour(11, ['breakfast', 'lunch', 'dinner'])).toBe('breakfast');
    expect(slotForHour(17, ['breakfast', 'lunch', 'dinner'])).toBe('lunch');
  });
});
