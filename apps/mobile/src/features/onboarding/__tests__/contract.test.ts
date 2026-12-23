/**
 * The app's option lists and limits must match the API contract (packages/api/openapi.json,
 * generated from the backend). Run `npm run api:sync` after backend changes, then this test.
 */
import openapi from '../../../../../../packages/api/openapi.json';
import en from '../../../i18n/locales/en/onboarding.json';
import hi from '../../../i18n/locales/hi/onboarding.json';
import * as o from '../options';

type JsonSchema = {
  enum?: unknown[];
  anyOf?: { enum?: unknown[] }[];
  items?: JsonSchema;
  minimum?: number;
  maximum?: number;
  maxLength?: number;
};
const schemas = (
  openapi as unknown as { components: { schemas: Record<string, { properties: Record<string, JsonSchema> }> } }
).components.schemas;
const prop = (schema: string, name: string): JsonSchema => {
  const p = schemas[schema]?.properties[name];
  if (!p) throw new Error(`${schema}.${name} missing from openapi.json`);
  return p;
};
const enumOf = (schema: string, name: string): unknown[] => {
  const p = prop(schema, name);
  return p.enum ?? p.items?.enum ?? p.anyOf?.flatMap((a) => a.enum ?? []) ?? [];
};
const sorted = (a: readonly unknown[]) => [...a].map(String).sort();

describe('options match the API', () => {
  it.each([
    ['OnboardingBasics', 'sexForCalc', o.SEXES],
    ['OnboardingGoal', 'goal', o.GOALS],
    ['OnboardingActivity', 'activityLevel', o.ACTIVITY_LEVELS],
    ['OnboardingActivity', 'experience', o.EXPERIENCE],
    ['OnboardingActivity', 'dailyActivity', o.DAILY_ACTIVITY],
    ['OnboardingWorkout', 'location', o.LOCATIONS],
    ['OnboardingWorkout', 'sessionMinutes', o.SESSION_MINUTES],
    ['OnboardingWorkout', 'equipment', o.EQUIPMENT],
    ['OnboardingDiet', 'type', o.DIET_TYPES],
    ['OnboardingDiet', 'allergies', o.ALLERGENS],
    ['OnboardingDiet', 'restrictions', o.RESTRICTIONS],
    ['OnboardingDiet', 'cuisines', o.CUISINES],
    ['OnboardingDiet', 'budget', o.BUDGETS],
    ['OnboardingDiet', 'region', o.REGIONS],
  ] as const)('%s.%s', (schema, name, values) => {
    expect(sorted(values)).toEqual(sorted(enumOf(schema, name)));
  });

  it.each([
    ['OnboardingBody', 'heightCm', o.LIMITS.heightCm],
    ['OnboardingBody', 'currentWeightKg', o.LIMITS.weightKg],
    ['OnboardingBody', 'waistCm', o.LIMITS.waistCm],
    ['OnboardingGoal', 'targetWeightKg', o.LIMITS.weightKg],
    ['OnboardingWorkout', 'daysPerWeek', o.LIMITS.daysPerWeek],
    ['OnboardingDiet', 'mealsPerDay', o.LIMITS.mealsPerDay],
    ['OnboardingDiet', 'monthlyFoodBudgetInr', o.LIMITS.monthlyFoodBudgetInr],
    ['OnboardingLifestyle', 'sleepHours', o.LIMITS.sleepHours],
    ['OnboardingLifestyle', 'stressLevel', o.LIMITS.stressLevel],
    ['OnboardingLifestyle', 'waterLitresBaseline', o.LIMITS.waterLitres],
  ] as const)('%s.%s limits', (schema, name, limits) => {
    const p = prop(schema, name);
    expect({ min: p.minimum, max: p.maximum }).toEqual({ min: limits.min, max: limits.max });
  });

  it('text limits', () => {
    expect(prop('OnboardingBasics', 'displayName').maxLength).toBe(o.LIMITS.displayName.max);
    expect(prop('OnboardingBasics', 'gender').maxLength).toBe(o.LIMITS.gender.max);
  });
});

describe('every option has English and Hindi labels', () => {
  const groups: [string, readonly (string | number)[], boolean][] = [
    ['basics.sex', o.SEXES, false],
    ['goal.options', o.GOALS, true],
    ['activity.levels', o.ACTIVITY_LEVELS, true],
    ['activity.experienceLevels', o.EXPERIENCE, true],
    ['activity.daily', o.DAILY_ACTIVITY, false],
    ['workout.locations', o.LOCATIONS, true],
    ['workout.equipmentOptions', o.EQUIPMENT, false],
    ['diet.types', o.DIET_TYPES, true],
    ['diet.allergens', o.ALLERGENS, false],
    ['diet.restrictionOptions', o.RESTRICTIONS, false],
    ['diet.cuisineOptions', o.CUISINES, false],
    ['diet.budgets', o.BUDGETS, true],
    ['diet.regions', o.REGIONS, false],
    ['titles', o.STEP_IDS, false],
  ];
  const get = (obj: unknown, path: string): unknown =>
    path.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown> | undefined)?.[k], obj);

  it.each(groups)('%s', (prefix, values, withDescription) => {
    for (const [name, dict] of [
      ['en', en],
      ['hi', hi],
    ] as const) {
      for (const v of values) {
        const entry = get(dict, `${prefix}.${String(v)}`);
        if (withDescription) {
          expect([name, v, typeof get(entry, 'label'), typeof get(entry, 'description')]).toEqual([
            name,
            v,
            'string',
            'string',
          ]);
        } else {
          expect([name, v, typeof entry]).toEqual([name, v, 'string']);
        }
      }
    }
  });
});
