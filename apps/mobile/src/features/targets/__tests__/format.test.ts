import openapi from '../../../../../../packages/api/openapi.json';
import en from '../../../i18n/locales/en/targets.json';
import hi from '../../../i18n/locales/hi/targets.json';
import { adjustmentKind, changedSections, formatInt, goalDuration, mlToLitres, signed } from '../format';

describe('targets formatting', () => {
  it('uses Indian digit grouping', () => {
    expect(formatInt(1850.4)).toBe('1,850');
    expect(formatInt(125000)).toBe('1,25,000');
  });

  it('shows water in litres to one decimal', () => {
    expect(mlToLitres(2500)).toBe('2.5');
    expect(mlToLitres(2960)).toBe('3');
    expect(mlToLitres(2140)).toBe('2.1');
  });

  it('signs changes with a real minus and no sign for zero', () => {
    expect(signed(250)).toBe('+250');
    expect(signed(-0.456, 2)).toBe('−0.46');
    expect(signed(0.001, 2)).toBe('0');
  });

  it('names the calorie adjustment', () => {
    expect(adjustmentKind(-500)).toBe('deficit');
    expect(adjustmentKind(300)).toBe('surplus');
    expect(adjustmentKind(-20)).toBe('maintenance');
  });

  it('switches long goal estimates to months', () => {
    expect(goalDuration(8.4)).toEqual({ unit: 'weeks', count: 8 });
    expect(goalDuration(0.2)).toEqual({ unit: 'weeks', count: 1 });
    expect(goalDuration(26)).toEqual({ unit: 'months', count: 6 });
  });

  it('sends only changed what-if fields', () => {
    type Sections = Record<string, Record<string, unknown>>;
    const base: Sections = {
      goal: { goal: 'weight_loss' },
      body: { currentWeightKg: 70 },
      workout: { daysPerWeek: 3, sessionMinutes: 30 },
    };
    const next: Sections = {
      goal: { goal: 'weight_loss' },
      body: { currentWeightKg: 68 },
      workout: { daysPerWeek: 4, sessionMinutes: undefined },
    };
    expect(changedSections(next, base)).toEqual({ body: { currentWeightKg: 68 }, workout: { daysPerWeek: 4 } });
    expect(changedSections(base, base)).toEqual({});
  });
});

describe('targets labels', () => {
  type P = Record<string, { enum?: (string | null)[]; properties?: P; items?: { properties?: P } }>;
  const props = (openapi as unknown as { components: { schemas: Record<string, { properties: P }> } }).components
    .schemas.CurrentTargets!.properties;
  it('covers every reason, intensity cap and BMI category in both languages', () => {
    const reasons = props.reason!.enum as string[];
    const caps = props.training!.properties!.intensityCap!.enum as string[];
    const bmi = props.indicators!.properties!.bmiCategory!.enum as string[];
    const waist = (props.indicators!.properties!.waistRisk!.enum ?? []).filter((v): v is string => v !== null);
    for (const dict of [en, hi]) {
      for (const r of reasons)
        expect([r, (dict.history.reason as Record<string, string>)[r]]).not.toEqual([r, undefined]);
      for (const c of caps) expect([c, (dict.intensityCap as Record<string, string>)[c]]).not.toEqual([c, undefined]);
      for (const b of bmi)
        expect([b, (dict.indicators.category as Record<string, string>)[b]]).not.toEqual([b, undefined]);
      for (const w of waist)
        expect([w, (dict.indicators.waist as Record<string, string>)[w]]).not.toEqual([w, undefined]);
    }
  });
});
