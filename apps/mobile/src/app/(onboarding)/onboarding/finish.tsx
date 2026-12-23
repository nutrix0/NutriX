import { ApiError } from '@nutrix/api';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { errorMessage } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { useHealthProfile } from '@/features/health/api';
import { AssessmentView } from '@/features/health/AssessmentView';
import { skippedSteps, useCompleteOnboarding, useOnboardingState } from '@/features/onboarding/api';
import { useCurrentTargets } from '@/features/targets/api';
import { TargetsSummary } from '@/features/targets/TargetsSummary';

/** Completes onboarding, then shows the screening result and the first targets. */
export default function OnboardingFinish() {
  const { t } = useTranslation(['onboarding', 'common']);
  const router = useRouter();
  const { reloadMe } = useAuth();
  const state = useOnboardingState();
  const complete = useCompleteOnboarding();
  const [starting, setStarting] = useState(false);
  const done = state.data?.completed === true || complete.isSuccess;
  const targets = useCurrentTargets(done);
  const health = useHealthProfile(done);

  useEffect(() => {
    if (state.data && !state.data.completed && complete.isIdle) complete.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.data?.completed]);

  if (complete.isError) {
    const err = complete.error;
    const missing =
      err instanceof ApiError && err.code === 'ONBOARDING_INCOMPLETE' ? Object.keys(err.fieldErrors()) : [];
    return (
      <Screen edges={['top', 'bottom']}>
        {missing.length > 0 ? (
          <View style={{ gap: 12 }}>
            <Text variant="title">{t('onboarding:finish.missingTitle')}</Text>
            <Text color="textMuted">{t('onboarding:finish.missingBody')}</Text>
            {missing.map((id) => (
              <Button
                key={id}
                variant="secondary"
                title={state.data?.steps.find((s) => s.id === id)?.title ?? id}
                onPress={() => router.push(`/onboarding/step/${id}`)}
              />
            ))}
          </View>
        ) : (
          <ErrorState error={err} onRetry={() => complete.mutate()} />
        )}
      </Screen>
    );
  }

  if (!done || targets.isPending) return <Loading label={t('onboarding:finish.calculating')} />;

  return (
    <Screen
      edges={['top', 'bottom']}
      footer={
        <Button
          title={t('onboarding:finish.start')}
          loading={starting}
          onPress={async () => {
            setStarting(true);
            await skippedSteps.clear();
            // Switches the root navigator to the app once the account shows onboarding as complete.
            const me = await reloadMe();
            if (!me) setStarting(false);
          }}
        />
      }
    >
      <Text variant="display">{t('onboarding:finish.title')}</Text>
      <Text color="textMuted">{t('onboarding:finish.body')}</Text>
      {targets.isError ? (
        <Notice tone="warning">{errorMessage(targets.error, t)}</Notice>
      ) : targets.data ? (
        <Card>
          <Text variant="heading">{t('onboarding:finish.targetsTitle')}</Text>
          <TargetsSummary targets={targets.data} />
        </Card>
      ) : null}
      {health.data ? (
        <View style={{ gap: 8 }}>
          <Text variant="heading">{t('onboarding:finish.screeningTitle')}</Text>
          <AssessmentView assessment={health.data.assessment} />
        </View>
      ) : (
        <>
          <Notice tone="info">{t('onboarding:finish.noScreening')}</Notice>
          <Text variant="caption" color="textMuted">
            {t('common:disclaimer')}
          </Text>
        </>
      )}
    </Screen>
  );
}
