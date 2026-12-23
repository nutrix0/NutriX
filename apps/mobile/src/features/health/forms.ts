import type { Schemas } from '@nutrix/api';

export type HealthAnswers = Schemas['HealthAnswers'];
export type Questionnaire = Schemas['HealthQuestionnaire'];
type Condition = NonNullable<HealthAnswers['conditions']>[number];
type Medication = NonNullable<HealthAnswers['medications']>[number];
type InjuryArea = NonNullable<HealthAnswers['injuries']>[number]['area'];
export type Pregnancy = NonNullable<HealthAnswers['pregnancy']>;

export const NOTE_MAX = 500;
export const INJURY_NOTE_MAX = 200;

export interface HealthDraft {
  /** null = not answered yet. */
  readiness: Record<string, boolean | null>;
  conditions: Condition[];
  medications: Medication[];
  /** Selected injury areas in the order picked. */
  injuries: { area: InjuryArea; current: boolean; note: string }[];
  pregnancy: Pregnancy;
  doctorClearance: boolean;
  otherNotes: string;
}

export type HealthFieldError = { code: 'answerAll' } | { code: 'tooLong'; max: number };

/** A draft for the questionnaire, prefilled from saved answers (when the version still has those questions). */
export function healthDraft(q: Questionnaire, saved?: HealthAnswers | null): HealthDraft {
  const savedReadiness = (saved?.readiness ?? {}) as Record<string, boolean | undefined>;
  const known = <T extends string>(values: readonly string[] | undefined, options: readonly { id: string }[]) =>
    (values ?? []).filter((v) => options.some((o) => o.id === v)) as T[];
  return {
    readiness: Object.fromEntries(q.readiness.map((r) => [r.id, savedReadiness[r.id] ?? null])),
    conditions: known<Condition>(saved?.conditions, q.conditions),
    medications: known<Medication>(saved?.medications, q.medications),
    injuries: (saved?.injuries ?? [])
      .filter((i) => q.injuryAreas.some((a) => a.id === i.area))
      .map((i) => ({ area: i.area, current: i.current, note: i.note ?? '' })),
    pregnancy: q.pregnancy.some((p) => p.id === saved?.pregnancy) ? (saved?.pregnancy as Pregnancy) : 'not_applicable',
    doctorClearance: saved?.doctorClearance ?? false,
    otherNotes: saved?.otherNotes ?? '',
  };
}

/** True when any readiness answer is "yes" (a doctor's clearance becomes relevant). */
export const anyReadinessYes = (d: HealthDraft): boolean => Object.values(d.readiness).some((v) => v === true);

export function buildHealthAnswers(
  d: HealthDraft,
): { ok: true; body: HealthAnswers } | { ok: false; errors: Record<string, HealthFieldError> } {
  const errors: Record<string, HealthFieldError> = {};
  if (Object.values(d.readiness).some((v) => v === null)) errors.readiness = { code: 'answerAll' };
  const notes = d.otherNotes.trim();
  if (notes.length > NOTE_MAX) errors.otherNotes = { code: 'tooLong', max: NOTE_MAX };
  d.injuries.forEach((i) => {
    if (i.note.trim().length > INJURY_NOTE_MAX)
      errors[`injuries.${i.area}`] = { code: 'tooLong', max: INJURY_NOTE_MAX };
  });
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const readiness = Object.fromEntries(
    Object.entries(d.readiness).map(([k, v]) => [k, v === true]),
  ) as HealthAnswers['readiness'];
  return {
    ok: true,
    body: {
      readiness,
      conditions: [...new Set(d.conditions)],
      medications: [...new Set(d.medications)],
      injuries: d.injuries.map((i) => ({
        area: i.area,
        current: i.current,
        ...(i.note.trim() ? { note: i.note.trim() } : {}),
      })),
      pregnancy: d.pregnancy,
      // Only meaningful when something needs clearing; never send a stale "yes".
      ...(anyReadinessYes(d) || d.conditions.length > 0 ? { doctorClearance: d.doctorClearance } : {}),
      ...(notes ? { otherNotes: notes } : {}),
    },
  };
}

/** Adds or removes an injury area, keeping existing details for areas that stay. */
export function toggleInjury(d: HealthDraft, area: InjuryArea): HealthDraft['injuries'] {
  return d.injuries.some((i) => i.area === area)
    ? d.injuries.filter((i) => i.area !== area)
    : [...d.injuries, { area, current: true, note: '' }];
}
