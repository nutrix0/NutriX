import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Loading, Screen, Text } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { skippedSteps, useOnboardingState } from '@/features/onboarding/api';
import { resumeStep } from '@/features/onboarding/forms';

/** Entry point: a short welcome on first visit, otherwise resume where the user left off. */
export default function OnboardingStart() {
  const { t } = useTranslation(['onboarding', 'common']);
  const { signOut } = useAuth();
  const state = useOnboardingState();
  const [skipped, setSkipped] = useState<string[] | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    void skippedSteps.get().then(setSkipped);
  }, []);

  if (state.isPending || skipped === null) return <Loading />;
  if (state.isError) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ErrorState error={state.error} onRetry={() => void state.refetch()} />
      </Screen>
    );
  }

  const fresh = state.data.steps.every((s) => !s.completed);
  if (!fresh || started) {
    const next = resumeStep(state.data.steps, skipped);
    return <Redirect href={next ? `/onboarding/step/${next}` : '/onboarding/health'} />;
  }

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <>
          <Button title={t('onboarding:welcome.start')} onPress={() => setStarted(true)} />
          <Button title={t('onboarding:welcome.signOut')} variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <Text variant="display">{t('onboarding:welcome.title')}</Text>
      <Text color="textMuted">{t('onboarding:welcome.body')}</Text>
      <Text>{t('onboarding:welcome.time')}</Text>
      <Text variant="caption" color="textMuted">
        {t('common:disclaimer')}
      </Text>
    </Screen>
  );
}
