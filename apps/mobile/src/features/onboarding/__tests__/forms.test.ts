import {
  buildStep,
  draftFromAnswers,
  nextStepAfter,
  parseNumber,
  previousStepBefore,
  resumeStep,
  serverFieldErrors,
  type Answers,
} from '../forms';

describe('parseNumber', () => {
  it('parses dots and Indian-keyboard commas, empty as null, garbage as NaN', () => {
    expect(parseNumber('62.5')).toBe(62.5);
    expect(parseNumber(' 62,5 ')).toBe(62.5);
    expect(parseNumber('170')).toBe(170);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('   ')).toBeNull();
    expect(parseNumber('abc')).toBeNaN();
    expect(parseNumber('6o')).toBeNaN();
  });
});

const saved: Answers = {
  basics: { displayName: 'Asha', sexForCalc: 'female' },
  body: { heightCm: 162, currentWeightKg: 68, waistCm: 84 },
  goal: { goal: 'weight_loss', targetWeightKg: 60 },
  activity: { activityLevel: 'light', experience: 'beginner', dailyActivity: 'desk' },
  workout: {
    location: 'home',
    daysPerWeek: 3,
    preferredDays: [5, 1, 3],
    sessionMinutes: 30,
    equipment: ['yoga_mat', 'dumbbells'],
  },
  diet: {
    type: 'vegetarian',
    jainFriendly: false,
    allergies: ['peanut'],
    restrictions: [],
    cuisines: ['south_indian'],
    mealsPerDay: 4,
    budget: 'medium',
    monthlyFoodBudgetInr: 6000,
    region: 'KA',
  },
  lifestyle: { sleepHours: 7, stressLevel: 3, waterLitresBaseline: 2 },
};

describe('draft ↔ API', () => {
  it.each(['basics', 'body', 'goal', 'activity', 'diet', 'lifestyle'] as const)(
    'round-trips saved %s answers',
    (step) => {
      const built = buildStep(step, draftFromAnswers(step, saved), { currentWeightKg: 68 });
      expect(built).toEqual({ ok: true, body: saved[step] });
    },
  );

  it('round-trips workout answers with preferred days sorted', () => {
    const built = buildStep('workout', draftFromAnswers('workout', saved));
    expect(built).toEqual({ ok: true, body: { ...saved.workout, preferredDays: [1, 3, 5] } });
  });

  it('starts empty steps with blank drafts and sensible counters', () => {
    expect(draftFromAnswers('body', {})).toEqual({ heightCm: '', currentWeightKg: '', waistCm: '' });
    expect(draftFromAnswers('workout', undefined).daysPerWeek).toBe(3);
    expect(draftFromAnswers('diet', {}).mealsPerDay).toBe(3);
    expect(draftFromAnswers('lifestyle', {})).toEqual({
      sleepHours: null,
      stressLevel: null,
      waterLitresBaseline: null,
    });
  });

  it('drops values the app no longer knows instead of sending them back', () => {
    const odd = { workout: { ...saved.workout, equipment: ['dumbbells', 'jetpack'] } } as unknown as Answers;
    expect(draftFromAnswers('workout', odd).equipment).toEqual(['dumbbells']);
  });
});

describe('validation', () => {
  it('requires name and sex, trims, and omits empty gender', () => {
    expect(buildStep('basics', { displayName: '  ', sexForCalc: undefined, gender: '' })).toEqual({
      ok: false,
      errors: { displayName: { code: 'required' }, sexForCalc: { code: 'required' } },
    });
    expect(buildStep('basics', { displayName: ' Ravi ', sexForCalc: 'male', gender: ' ' })).toEqual({
      ok: true,
      body: { displayName: 'Ravi', sexForCalc: 'male' },
    });
  });

  it('checks body ranges from the API schema', () => {
    const r = buildStep('body', { heightCm: '119', currentWeightKg: 'x', waistCm: '250' });
    expect(r).toEqual({
      ok: false,
      errors: {
        heightCm: { code: 'range', min: 120, max: 230 },
        currentWeightKg: { code: 'number' },
        waistCm: { code: 'range', min: 40, max: 200 },
      },
    });
    expect(buildStep('body', { heightCm: '175,5', currentWeightKg: '80', waistCm: '' })).toEqual({
      ok: true,
      body: { heightCm: 175.5, currentWeightKg: 80 },
    });
  });

  it('checks the target weight points the right way for the goal', () => {
    expect(buildStep('goal', { goal: 'weight_loss', targetWeightKg: '70' }, { currentWeightKg: 68 })).toMatchObject({
      ok: false,
      errors: { targetWeightKg: { code: 'targetBelowCurrent' } },
    });
    expect(buildStep('goal', { goal: 'muscle_gain', targetWeightKg: '60' }, { currentWeightKg: 68 })).toMatchObject({
      ok: false,
      errors: { targetWeightKg: { code: 'targetAboveCurrent' } },
    });
    expect(buildStep('goal', { goal: 'general_fitness', targetWeightKg: '' }, { currentWeightKg: 68 })).toEqual({
      ok: true,
      body: { goal: 'general_fitness' },
    });
  });

  it('requires preferred days to match days per week (as the server does)', () => {
    const draft = {
      location: 'gym' as const,
      daysPerWeek: 4,
      preferredDays: [1, 3],
      sessionMinutes: 45 as const,
      equipment: [],
    };
    expect(buildStep('workout', draft)).toEqual({
      ok: false,
      errors: { preferredDays: { code: 'daysMatch', count: 4 } },
    });
    expect(buildStep('workout', { ...draft, preferredDays: [] })).toEqual({
      ok: true,
      body: { location: 'gym', daysPerWeek: 4, sessionMinutes: 45, equipment: [] },
    });
  });

  it('requires diet type and budget; monthly budget must be a whole number in range', () => {
    const base = draftFromAnswers('diet', {});
    expect(buildStep('diet', { ...base, monthlyFoodBudgetInr: '100' })).toEqual({
      ok: false,
      errors: {
        type: { code: 'required' },
        budget: { code: 'required' },
        monthlyFoodBudgetInr: { code: 'range', min: 500, max: 200000 },
      },
    });
    expect(buildStep('diet', { ...base, type: 'vegan', budget: 'low', monthlyFoodBudgetInr: '4500.5' })).toMatchObject({
      ok: false,
      errors: { monthlyFoodBudgetInr: { code: 'integer' } },
    });
  });

  it('sends only lifestyle answers the user gave', () => {
    expect(buildStep('lifestyle', { sleepHours: 7.5, stressLevel: null, waterLitresBaseline: null })).toEqual({
      ok: true,
      body: { sleepHours: 7.5 },
    });
    expect(buildStep('lifestyle', { sleepHours: null, stressLevel: null, waterLitresBaseline: null })).toEqual({
      ok: true,
      body: {},
    });
  });
});

describe('flow', () => {
  const steps = [
    { id: 'basics', required: true, completed: true },
    { id: 'body', required: true, completed: false },
    { id: 'lifestyle', required: false, completed: false },
  ];

  it('resumes at the first unfinished required step, then unskipped optional steps', () => {
    expect(resumeStep(steps)).toBe('body');
    const allRequired = steps.map((s) => (s.required ? { ...s, completed: true } : s));
    expect(resumeStep(allRequired)).toBe('lifestyle');
    expect(resumeStep(allRequired, ['lifestyle'])).toBeNull();
  });

  it('moves between steps in server order', () => {
    expect(nextStepAfter(steps, 'basics')).toBe('body');
    expect(nextStepAfter(steps, 'lifestyle')).toBeNull();
    expect(previousStepBefore(steps, 'body')).toBe('basics');
    expect(previousStepBefore(steps, 'basics')).toBeNull();
  });

  it('maps server field errors to form fields', () => {
    expect(serverFieldErrors({ preferredDays: 'must list exactly daysPerWeek days', 'equipment.2': 'bad' })).toEqual({
      preferredDays: 'must list exactly daysPerWeek days',
      equipment: 'bad',
    });
  });
});
