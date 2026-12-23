import { ApiError } from '@nutrix/api';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/api/query';
import { useOnboardingState, useSaveStep, type OnboardingState } from './api';
import { buildStep, draftFromAnswers, serverFieldErrors, type Drafts } from './forms';
import { fieldErrorText } from './StepForm';
import type { StepId } from './options';

/**
 * Draft, validation and saving for one step. Used by onboarding and by "edit profile".
 * `save()` resolves to the new onboarding state, or null if validation or the request failed.
 */
export function useStepEditor<S extends StepId>(step: S) {
  const { t } = useTranslation(['onboarding', 'common']);
  const state = useOnboardingState();
  const save = useSaveStep();
  const [draft, setDraft] = useState<Drafts[S] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Start from the saved answers once they load (and again if the step changes). Adjusting state during
  // render (instead of in an effect) avoids a render with a stale draft.
  const seedKey = state.data ? step : null;
  const [seededFor, setSeededFor] = useState<string | null>(null);
  if (seedKey !== seededFor) {
    setSeededFor(seedKey);
    if (state.data) setDraft(draftFromAnswers(step, state.data.answers));
    setErrors({});
    setFormError(null);
  }

  const info = useMemo(() => state.data?.steps.find((s) => s.id === step), [state.data, step]);

  const update = (next: Drafts[S]) => {
    setDraft(next);
    if (Object.keys(errors).length > 0) setErrors({});
  };

  async function submit(): Promise<OnboardingState | null> {
    if (!draft) return null;
    setFormError(null);
    const built = buildStep(step, draft, { currentWeightKg: state.data?.answers.body?.currentWeightKg });
    if (!built.ok) {
      setErrors(Object.fromEntries(Object.entries(built.errors).map(([k, e]) => [k, fieldErrorText(t, e)])));
      return null;
    }
    try {
      return await save.mutateAsync({ step, body: built.body });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
        const fields = serverFieldErrors(err.fieldErrors());
        setErrors(fields);
        if (Object.keys(fields).length === 0) setFormError(err.message);
      } else {
        setFormError(errorMessage(err, t));
      }
      return null;
    }
  }

  return { state, info, draft, setDraft: update, errors, formError, submit, saving: save.isPending };
}
