import type { Schemas } from '@nutrix/api';

type Basics = Schemas['OnboardingBasics'];
type Goal = Schemas['OnboardingGoal'];
type Activity = Schemas['OnboardingActivity'];
type Workout = Schemas['OnboardingWorkout'];
type Diet = Schemas['OnboardingDiet'];

export type StepId = 'basics' | 'body' | 'goal' | 'activity' | 'workout' | 'diet' | 'lifestyle';
/** Server order (GET /v1/onboarding returns the same order). */
export const STEP_IDS = [
  'basics',
  'body',
  'goal',
  'activity',
  'workout',
  'diet',
  'lifestyle',
] as const satisfies readonly StepId[];
export const isStepId = (v: unknown): v is StepId =>
  typeof v === 'string' && (STEP_IDS as readonly string[]).includes(v);

export const SEXES = ['female', 'male', 'unspecified'] as const satisfies readonly Basics['sexForCalc'][];
export const GOALS = [
  'weight_loss',
  'fat_loss',
  'muscle_gain',
  'weight_gain',
  'strength',
  'general_fitness',
  'endurance',
  'mobility',
] as const satisfies readonly Goal['goal'][];
export const ACTIVITY_LEVELS = [
  'sedentary',
  'light',
  'moderate',
  'active',
  'very_active',
] as const satisfies readonly Activity['activityLevel'][];
export const EXPERIENCE = ['beginner', 'intermediate', 'advanced'] as const satisfies readonly Activity['experience'][];
export const DAILY_ACTIVITY = ['desk', 'standing', 'manual_labour', 'mixed'] as const satisfies readonly NonNullable<
  Activity['dailyActivity']
>[];
export const LOCATIONS = ['home', 'gym', 'both'] as const satisfies readonly Workout['location'][];
export const SESSION_MINUTES = [15, 20, 30, 45, 60, 75, 90] as const satisfies readonly Workout['sessionMinutes'][];
export const EQUIPMENT = [
  'none',
  'dumbbells',
  'barbell',
  'kettlebell',
  'resistance_bands',
  'pullup_bar',
  'bench',
  'yoga_mat',
  'skipping_rope',
  'treadmill',
  'stationary_bike',
  'full_gym',
] as const satisfies readonly NonNullable<Workout['equipment']>[number][];
export const DIET_TYPES = [
  'vegetarian',
  'eggetarian',
  'non_vegetarian',
  'vegan',
] as const satisfies readonly Diet['type'][];
export const ALLERGENS = [
  'milk',
  'gluten',
  'peanut',
  'tree_nut',
  'soy',
  'egg',
  'fish',
  'shellfish',
  'sesame',
  'mustard',
] as const satisfies readonly NonNullable<Diet['allergies']>[number][];
export const RESTRICTIONS = [
  'no_onion_garlic',
  'no_beef',
  'no_pork',
  'halal_only',
  'lactose_free',
  'gluten_free',
  'low_salt',
  'no_mushroom',
] as const satisfies readonly NonNullable<Diet['restrictions']>[number][];
export const CUISINES = [
  'north_indian',
  'south_indian',
  'punjabi',
  'gujarati',
  'maharashtrian',
  'bengali',
  'rajasthani',
  'kerala',
  'tamil',
  'andhra_telangana',
  'kashmiri',
  'goan',
  'northeast',
  'bihari',
  'odia',
  'continental',
] as const satisfies readonly NonNullable<Diet['cuisines']>[number][];
export const BUDGETS = ['low', 'medium', 'high'] as const satisfies readonly Diet['budget'][];
export const REGIONS = [
  'AN',
  'AP',
  'AR',
  'AS',
  'BR',
  'CH',
  'CG',
  'DH',
  'DL',
  'GA',
  'GJ',
  'HR',
  'HP',
  'JK',
  'JH',
  'KA',
  'KL',
  'LA',
  'LD',
  'MP',
  'MH',
  'MN',
  'ML',
  'MZ',
  'NL',
  'OD',
  'PY',
  'PB',
  'RJ',
  'SK',
  'TN',
  'TS',
  'TR',
  'UP',
  'UK',
  'WB',
] as const satisfies readonly NonNullable<Diet['region']>[];

/** Numeric limits mirrored from the API schemas (the server re-validates). */
export const LIMITS = {
  displayName: { max: 50 },
  gender: { max: 30 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 300 },
  waistCm: { min: 40, max: 200 },
  daysPerWeek: { min: 1, max: 7 },
  mealsPerDay: { min: 3, max: 6 },
  monthlyFoodBudgetInr: { min: 500, max: 200_000 },
  sleepHours: { min: 3, max: 14 },
  stressLevel: { min: 1, max: 5 },
  waterLitres: { min: 0, max: 8 },
} as const;
