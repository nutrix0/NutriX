import type { Schemas } from '@nutrix/api';
import { ALLERGENS, CUISINES, EQUIPMENT, LIMITS, REGIONS, RESTRICTIONS, type StepId } from './options';

/**
 * Onboarding step forms: what the user is editing (a draft, text fields as strings),
 * how it maps to and from the API, and client-side checks that mirror the server's.
 * The server validates again; its field errors are shown the same way.
 */

export type StepBodies = {
  basics: Schemas['OnboardingBasics'];
  body: Schemas['OnboardingBody'];
  goal: Schemas['OnboardingGoal'];
  activity: Schemas['OnboardingActivity'];
  workout: Schemas['OnboardingWorkout'];
  diet: Schemas['OnboardingDiet'];
  lifestyle: Schemas['OnboardingLifestyle'];
};
export type Answers = Schemas['UpdateProfileRequest'];

type Sex = StepBodies['basics']['sexForCalc'];
type Goal = StepBodies['goal']['goal'];
type Activity = StepBodies['activity'];
type Workout = StepBodies['workout'];
type Diet = StepBodies['diet'];
type Equipment = NonNullable<Workout['equipment']>[number];

export interface Drafts {
  basics: { displayName: string; sexForCalc: Sex | undefined; gender: string };
  body: { heightCm: string; currentWeightKg: string; waistCm: string };
  goal: { goal: Goal | undefined; targetWeightKg: string };
  activity: {
    activityLevel: Activity['activityLevel'] | undefined;
    experience: Activity['experience'] | undefined;
    dailyActivity: Activity['dailyActivity'] | undefined;
  };
  workout: {
    location: Workout['location'] | undefined;
    daysPerWeek: number;
    preferredDays: number[];
    sessionMinutes: Workout['sessionMinutes'] | undefined;
    equipment: Equipment[];
  };
  diet: {
    type: Diet['type'] | undefined;
    jainFriendly: boolean;
    allergies: NonNullable<Diet['allergies']>;
    restrictions: NonNullable<Diet['restrictions']>;
    cuisines: NonNullable<Diet['cuisines']>;
    mealsPerDay: number;
    budget: Diet['budget'] | undefined;
    monthlyFoodBudgetInr: string;
    region: Diet['region'] | undefined;
  };
  lifestyle: { sleepHours: number | null; stressLevel: number | null; waterLitresBaseline: number | null };
}

export type FieldError =
  | { code: 'required' }
  | { code: 'range'; min: number; max: number }
  | { code: 'integer' }
  | { code: 'number' }
  | { code: 'tooLong'; max: number }
  | { code: 'daysMatch'; count: number }
  | { code: 'targetBelowCurrent' }
  | { code: 'targetAboveCurrent' };
export type FieldErrors = Record<string, FieldError>;

/** Context from other steps that some checks need. */
export interface StepContext {
  currentWeightKg?: number | undefined;
}

// ---------- number helpers ----------

/** Parses a user-typed number ("62,5" works too). Empty → null; garbage → NaN. */
export function parseNumber(text: string): number | null {
  const s = text.trim().replace(',', '.');
  if (s === '') return null;
  if (!/^-?\d*\.?\d+$/.test(s) && !/^-?\d+\.$/.test(s)) return Number.NaN;
  return Number(s);
}

const numText = (n: number | null | undefined): string => (n === null || n === undefined ? '' : String(n));

function checkNumber(
  errors: FieldErrors,
  field: string,
  text: string,
  limits: { min: number; max: number },
  opts: { required?: boolean; integer?: boolean } = {},
): number | undefined {
  const n = parseNumber(text);
  if (n === null) {
    if (opts.required) errors[field] = { code: 'required' };
    return undefined;
  }
  if (Number.isNaN(n)) {
    errors[field] = { code: 'number' };
    return undefined;
  }
  if (opts.integer && !Number.isInteger(n)) {
    errors[field] = { code: 'integer' };
    return undefined;
  }
  if (n < limits.min || n > limits.max) {
    errors[field] = { code: 'range', min: limits.min, max: limits.max };
    return undefined;
  }
  return n;
}

const keepKnown = <T extends string>(values: readonly string[] | undefined, known: readonly T[]): T[] =>
  (values ?? []).filter((v): v is T => (known as readonly string[]).includes(v));

// ---------- API → draft ----------

export function draftFromAnswers<S extends StepId>(step: S, answers: Answers | undefined): Drafts[S] {
  return DRAFT_FROM[step](answers ?? {}) as Drafts[S];
}

const DRAFT_FROM: { [S in StepId]: (a: Answers) => Drafts[S] } = {
  basics: (a) => ({
    displayName: a.basics?.displayName ?? '',
    sexForCalc: a.basics?.sexForCalc,
    gender: a.basics?.gender ?? '',
  }),
  body: (a) => ({
    heightCm: numText(a.body?.heightCm),
    currentWeightKg: numText(a.body?.currentWeightKg),
    waistCm: numText(a.body?.waistCm),
  }),
  goal: (a) => ({ goal: a.goal?.goal, targetWeightKg: numText(a.goal?.targetWeightKg) }),
  activity: (a) => ({
    activityLevel: a.activity?.activityLevel,
    experience: a.activity?.experience,
    dailyActivity: a.activity?.dailyActivity,
  }),
  workout: (a) => ({
    location: a.workout?.location,
    daysPerWeek: a.workout?.daysPerWeek ?? 3,
    preferredDays: [...(a.workout?.preferredDays ?? [])].sort((x, y) => x - y),
    sessionMinutes: a.workout?.sessionMinutes,
    equipment: keepKnown(a.workout?.equipment, EQUIPMENT),
  }),
  diet: (a) => ({
    type: a.diet?.type,
    jainFriendly: a.diet?.jainFriendly ?? false,
    allergies: keepKnown(a.diet?.allergies, ALLERGENS),
    restrictions: keepKnown(a.diet?.restrictions, RESTRICTIONS),
    cuisines: keepKnown(a.diet?.cuisines, CUISINES),
    mealsPerDay: a.diet?.mealsPerDay ?? 3,
    budget: a.diet?.budget,
    monthlyFoodBudgetInr: numText(a.diet?.monthlyFoodBudgetInr),
    region: a.diet?.region && (REGIONS as readonly string[]).includes(a.diet.region) ? a.diet.region : undefined,
  }),
  lifestyle: (a) => ({
    sleepHours: a.lifestyle?.sleepHours ?? null,
    stressLevel: a.lifestyle?.stressLevel ?? null,
    waterLitresBaseline: a.lifestyle?.waterLitresBaseline ?? null,
  }),
};

// ---------- draft → API (with validation) ----------

export type StepResult<S extends StepId> = { ok: true; body: StepBodies[S] } | { ok: false; errors: FieldErrors };

export function buildStep<S extends StepId>(step: S, draft: Drafts[S], ctx: StepContext = {}): StepResult<S> {
  return (BUILD[step] as (d: Drafts[S], c: StepContext) => StepResult<S>)(draft, ctx);
}

const result = <S extends StepId>(errors: FieldErrors, body: () => StepBodies[S]): StepResult<S> =>
  Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, body: body() };

const BUILD: { [S in StepId]: (d: Drafts[S], c: StepContext) => StepResult<S> } = {
  basics: (d) => {
    const errors: FieldErrors = {};
    const name = d.displayName.trim();
    if (!name) errors.displayName = { code: 'required' };
    else if (name.length > LIMITS.displayName.max)
      errors.displayName = { code: 'tooLong', max: LIMITS.displayName.max };
    if (!d.sexForCalc) errors.sexForCalc = { code: 'required' };
    const gender = d.gender.trim();
    if (gender.length > LIMITS.gender.max) errors.gender = { code: 'tooLong', max: LIMITS.gender.max };
    return result<'basics'>(errors, () => ({
      displayName: name,
      sexForCalc: d.sexForCalc as Sex,
      ...(gender ? { gender } : {}),
    }));
  },
  body: (d) => {
    const errors: FieldErrors = {};
    const heightCm = checkNumber(errors, 'heightCm', d.heightCm, LIMITS.heightCm, { required: true });
    const currentWeightKg = checkNumber(errors, 'currentWeightKg', d.currentWeightKg, LIMITS.weightKg, {
      required: true,
    });
    const waistCm = checkNumber(errors, 'waistCm', d.waistCm, LIMITS.waistCm);
    return result<'body'>(errors, () => ({
      heightCm: heightCm as number,
      currentWeightKg: currentWeightKg as number,
      ...(waistCm !== undefined ? { waistCm } : {}),
    }));
  },
  goal: (d, ctx) => {
    const errors: FieldErrors = {};
    if (!d.goal) errors.goal = { code: 'required' };
    const target = checkNumber(errors, 'targetWeightKg', d.targetWeightKg, LIMITS.weightKg);
    const current = ctx.currentWeightKg;
    if (target !== undefined && current !== undefined && d.goal) {
      if ((d.goal === 'weight_loss' || d.goal === 'fat_loss') && target >= current) {
        errors.targetWeightKg = { code: 'targetBelowCurrent' };
      } else if ((d.goal === 'weight_gain' || d.goal === 'muscle_gain') && target < current) {
        errors.targetWeightKg = { code: 'targetAboveCurrent' };
      }
    }
    return result<'goal'>(errors, () => ({
      goal: d.goal as Goal,
      ...(target !== undefined ? { targetWeightKg: target } : {}),
    }));
  },
  activity: (d) => {
    const errors: FieldErrors = {};
    if (!d.activityLevel) errors.activityLevel = { code: 'required' };
    if (!d.experience) errors.experience = { code: 'required' };
    return result<'activity'>(errors, () => ({
      activityLevel: d.activityLevel as Activity['activityLevel'],
      experience: d.experience as Activity['experience'],
      ...(d.dailyActivity ? { dailyActivity: d.dailyActivity } : {}),
    }));
  },
  workout: (d) => {
    const errors: FieldErrors = {};
    if (!d.location) errors.location = { code: 'required' };
    if (!d.sessionMinutes) errors.sessionMinutes = { code: 'required' };
    const { min, max } = LIMITS.daysPerWeek;
    if (!Number.isInteger(d.daysPerWeek) || d.daysPerWeek < min || d.daysPerWeek > max) {
      errors.daysPerWeek = { code: 'range', min, max };
    }
    const days = [...new Set(d.preferredDays)].sort((x, y) => x - y);
    if (days.length > 0 && days.length !== d.daysPerWeek)
      errors.preferredDays = { code: 'daysMatch', count: d.daysPerWeek };
    return result<'workout'>(errors, () => ({
      location: d.location as Workout['location'],
      daysPerWeek: d.daysPerWeek,
      sessionMinutes: d.sessionMinutes as Workout['sessionMinutes'],
      ...(days.length > 0 ? { preferredDays: days } : {}),
      equipment: [...new Set(d.equipment)],
    }));
  },
  diet: (d) => {
    const errors: FieldErrors = {};
    if (!d.type) errors.type = { code: 'required' };
    if (!d.budget) errors.budget = { code: 'required' };
    const { min, max } = LIMITS.mealsPerDay;
    if (!Number.isInteger(d.mealsPerDay) || d.mealsPerDay < min || d.mealsPerDay > max) {
      errors.mealsPerDay = { code: 'range', min, max };
    }
    const monthly = checkNumber(errors, 'monthlyFoodBudgetInr', d.monthlyFoodBudgetInr, LIMITS.monthlyFoodBudgetInr, {
      integer: true,
    });
    return result<'diet'>(errors, () => ({
      type: d.type as Diet['type'],
      jainFriendly: d.jainFriendly,
      allergies: [...new Set(d.allergies)],
      restrictions: [...new Set(d.restrictions)],
      cuisines: [...new Set(d.cuisines)],
      mealsPerDay: d.mealsPerDay,
      budget: d.budget as Diet['budget'],
      ...(monthly !== undefined ? { monthlyFoodBudgetInr: monthly } : {}),
      ...(d.region ? { region: d.region } : {}),
    }));
  },
  lifestyle: (d) => {
    const errors: FieldErrors = {};
    const inRange = (field: string, v: number | null, l: { min: number; max: number }) => {
      if (v !== null && (v < l.min || v > l.max)) errors[field] = { code: 'range', min: l.min, max: l.max };
    };
    inRange('sleepHours', d.sleepHours, LIMITS.sleepHours);
    inRange('stressLevel', d.stressLevel, LIMITS.stressLevel);
    inRange('waterLitresBaseline', d.waterLitresBaseline, LIMITS.waterLitres);
    return result<'lifestyle'>(errors, () => ({
      ...(d.sleepHours !== null ? { sleepHours: d.sleepHours } : {}),
      ...(d.stressLevel !== null ? { stressLevel: d.stressLevel } : {}),
      ...(d.waterLitresBaseline !== null ? { waterLitresBaseline: d.waterLitresBaseline } : {}),
    }));
  },
};

// ---------- flow ----------

export interface StepInfo {
  id: string;
  required: boolean;
  completed: boolean;
}

/**
 * Where to resume: the first unfinished required step; otherwise an unfinished optional
 * step the user hasn't skipped on this phone; otherwise null (go to health screening).
 */
export function resumeStep(steps: readonly StepInfo[], skipped: readonly string[] = []): string | null {
  const required = steps.find((s) => s.required && !s.completed);
  if (required) return required.id;
  return steps.find((s) => !s.required && !s.completed && !skipped.includes(s.id))?.id ?? null;
}

/** The step after `id` in server order, or null after the last one. */
export function nextStepAfter(steps: readonly StepInfo[], id: string): string | null {
  const i = steps.findIndex((s) => s.id === id);
  return i >= 0 && i + 1 < steps.length ? (steps[i + 1]?.id ?? null) : null;
}

export function previousStepBefore(steps: readonly StepInfo[], id: string): string | null {
  const i = steps.findIndex((s) => s.id === id);
  return i > 0 ? (steps[i - 1]?.id ?? null) : null;
}

/** Strips the request location from server field-error paths: "body.heightCm" → "heightCm". */
export function serverFieldErrors(errors: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [path, message] of Object.entries(errors)) {
    const key = path.split('.').filter((p) => !/^\d+$/.test(p))[0] ?? path;
    out[key] ??= message;
  }
  return out;
}
