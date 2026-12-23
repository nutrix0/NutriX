import openapi from '../../../../../../packages/api/openapi.json';
import en from '../../../i18n/locales/en/health.json';
import hi from '../../../i18n/locales/hi/health.json';
import { anyReadinessYes, buildHealthAnswers, healthDraft, toggleInjury, type Questionnaire } from '../forms';

const q: Questionnaire = {
  version: 2,
  readiness: [
    { id: 'heart_condition', text: 'Heart?' },
    { id: 'chest_pain', text: 'Chest pain?' },
  ],
  conditions: [{ id: 'asthma' }, { id: 'pcos' }],
  medications: [{ id: 'thyroid' }],
  injuryAreas: [{ id: 'knee' }, { id: 'wrist' }],
  pregnancy: [{ id: 'not_applicable' }, { id: 'none' }, { id: 'pregnant' }],
  doctorClearance: { text: 'A doctor cleared me.' },
};

describe('health draft', () => {
  it('starts with every readiness question unanswered', () => {
    const d = healthDraft(q);
    expect(d.readiness).toEqual({ heart_condition: null, chest_pain: null });
    expect(d.pregnancy).toBe('not_applicable');
    expect(buildHealthAnswers(d)).toEqual({ ok: false, errors: { readiness: { code: 'answerAll' } } });
  });

  it('prefills saved answers and ignores options the questionnaire no longer has', () => {
    const d = healthDraft(q, {
      readiness: { heart_condition: false, chest_pain: true } as never,
      conditions: ['asthma', 'epilepsy'],
      medications: [],
      injuries: [{ area: 'knee', current: false, note: 'old ACL' }],
      pregnancy: 'none',
      doctorClearance: true,
    });
    expect(d.conditions).toEqual(['asthma']);
    expect(d.injuries).toEqual([{ area: 'knee', current: false, note: 'old ACL' }]);
    expect(anyReadinessYes(d)).toBe(true);
  });

  it('builds the request, including clearance only when something needs clearing', () => {
    const d = { ...healthDraft(q), readiness: { heart_condition: false, chest_pain: false }, doctorClearance: true };
    expect(buildHealthAnswers(d)).toEqual({
      ok: true,
      body: {
        readiness: { heart_condition: false, chest_pain: false },
        conditions: [],
        medications: [],
        injuries: [],
        pregnancy: 'not_applicable',
      },
    });
    const yes = { ...d, readiness: { heart_condition: true, chest_pain: false }, otherNotes: '  knee clicks ' };
    expect(buildHealthAnswers(yes)).toMatchObject({
      ok: true,
      body: { doctorClearance: true, otherNotes: 'knee clicks' },
    });
  });

  it('limits note lengths like the server', () => {
    const d = {
      ...healthDraft(q),
      readiness: { heart_condition: false, chest_pain: false },
      otherNotes: 'x'.repeat(501),
      injuries: [{ area: 'knee' as const, current: true, note: 'y'.repeat(201) }],
    };
    expect(buildHealthAnswers(d)).toEqual({
      ok: false,
      errors: { otherNotes: { code: 'tooLong', max: 500 }, 'injuries.knee': { code: 'tooLong', max: 200 } },
    });
  });

  it('toggles injury areas without losing details of the others', () => {
    const d = { ...healthDraft(q), injuries: [{ area: 'knee' as const, current: false, note: 'n' }] };
    expect(toggleInjury(d, 'wrist')).toEqual([
      { area: 'knee', current: false, note: 'n' },
      { area: 'wrist', current: true, note: '' },
    ]);
    expect(toggleInjury(d, 'knee')).toEqual([]);
  });
});

describe('labels for every API value', () => {
  type S = {
    properties: Record<
      string,
      { enum?: string[]; items?: { enum?: string[]; properties?: Record<string, { enum?: string[] }> } }
    >;
  };
  const schemas = (openapi as unknown as { components: { schemas: Record<string, S> } }).components.schemas;
  const answers = schemas.HealthAnswers!.properties;
  const assessment = schemas.SafetyAssessment!.properties;
  const cases: [string, string[]][] = [
    ['conditions', answers.conditions!.items!.enum!],
    ['medications', answers.medications!.items!.enum!],
    ['injuryAreas', answers.injuries!.items!.properties!.area!.enum!],
    ['pregnancy', answers.pregnancy!.enum!],
    ['tags', assessment.constraintTags!.items!.enum!],
    ['risk', assessment.riskLevel!.enum!],
    ['referrals', assessment.referrals!.items!.properties!.code!.enum!],
  ];
  it.each(cases)('%s', (group, values) => {
    for (const dict of [en, hi] as unknown as Record<string, Record<string, unknown>>[]) {
      for (const v of values) expect([group, v, dict[group]?.[v] !== undefined]).toEqual([group, v, true]);
    }
  });
});
