import { ApiError } from '@nutrix/api';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/api/query';
import { useOnboardingState } from '@/features/onboarding/api';
import {
  healthConsentOf,
  useConsents,
  useHealthProfile,
  useQuestionnaire,
  useSaveHealth,
  type HealthProfile,
} from './api';
import { buildHealthAnswers, healthDraft, type HealthDraft } from './forms';

/** Everything the health screens need: consent, questionnaire, saved answers, draft and saving. */
export function useHealthEditor() {
  const { t } = useTranslation(['health', 'common']);
  const consents = useConsents();
  const consent = healthConsentOf(consents.data);
  const granted = consent?.granted === true;
  const questionnaire = useQuestionnaire();
  const profile = useHealthProfile(granted);
  const onboarding = useOnboardingState();
  const save = useSaveHealth();
  const [draft, setDraft] = useState<HealthDraft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const ready = questionnaire.data !== undefined && (!granted || profile.data !== undefined);
  // Seed the draft once the questionnaire (and saved answers, if consented) have loaded.
  const [seeded, setSeeded] = useState(false);
  if (ready && !seeded && questionnaire.data) {
    setSeeded(true);
    setDraft(healthDraft(questionnaire.data, profile.data?.answers));
  }

  const loading = consents.isPending || questionnaire.isPending || (granted && profile.isPending) || (ready && !draft);
  const error = consents.error ?? questionnaire.error ?? profile.error ?? null;

  async function submit(): Promise<HealthProfile | null> {
    if (!draft) return null;
    setFormError(null);
    const built = buildHealthAnswers(draft);
    if (!built.ok) {
      setErrors(Object.fromEntries(Object.entries(built.errors).map(([k, e]) => [k, t(`health:errors.${e.code}`, e)])));
      return null;
    }
    setErrors({});
    try {
      return await save.mutateAsync(built.body);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONSENT_REQUIRED') {
        void consents.refetch();
        setFormError(t('health:errors.consentRequired'));
      } else if (err instanceof ApiError && err.code === 'VALIDATION_FAILED' && Object.keys(err.fieldErrors()).length) {
        setErrors(err.fieldErrors());
      } else {
        setFormError(errorMessage(err, t));
      }
      return null;
    }
  }

  return {
    consent,
    granted,
    questionnaire: questionnaire.data,
    profile: profile.data ?? null,
    showPregnancy: onboarding.data?.answers.basics?.sexForCalc !== 'male',
    draft,
    setDraft: (d: HealthDraft) => {
      setDraft(d);
      if (Object.keys(errors).length) setErrors({});
    },
    errors,
    formError,
    loading,
    error,
    retry: () => {
      void consents.refetch();
      void questionnaire.refetch();
      if (granted) void profile.refetch();
    },
    submit,
    saving: save.isPending,
  };
}
