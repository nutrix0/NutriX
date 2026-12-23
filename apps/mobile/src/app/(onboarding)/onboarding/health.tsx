import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Loading, Notice, Screen } from '@/components/ui';
import { ConsentCard } from '@/features/health/ConsentCard';
import { HealthForm } from '@/features/health/HealthForm';
import { useHealthEditor } from '@/features/health/useHealthEditor';
import { useOnboardingState } from '@/features/onboarding/api';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';

/** Health screening during onboarding: consent first, then the questionnaire. Both can be skipped. */
export default function OnboardingHealth() {
  const { t } = useTranslation(['health', 'common']);
  const router = useRouter();
  const state = useOnboardingState();
  const h = useHealthEditor();
  const total = (state.data?.steps.length ?? 7) + 2;
  const finish = () => router.push('/onboarding/finish');

  if (h.loading) return <Loading />;
  if (h.error || !h.questionnaire || !h.consent) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ErrorState error={h.error} onRetry={h.retry} />
      </Screen>
    );
  }

  if (!h.granted) {
    return (
      <OnboardingFrame
        position={total - 1}
        total={total}
        title={t('health:title')}
        why={t('health:why')}
        footer={<Button title={t('common:actions.back')} variant="ghost" onPress={() => router.back()} />}
      >
        <ConsentCard consent={h.consent} onDecline={finish} />
        <Notice tone="info">{t('health:skipEffect')}</Notice>
      </OnboardingFrame>
    );
  }

  return (
    <OnboardingFrame
      position={total - 1}
      total={total}
      title={t('health:title')}
      why={t('health:why')}
      footer={
        <>
          <Button
            title={t('health:saveAndContinue')}
            loading={h.saving}
            onPress={async () => {
              if (await h.submit()) finish();
            }}
          />
          <Button title={t('health:answerLater')} variant="ghost" onPress={finish} />
        </>
      }
    >
      {h.formError ? <Notice tone="danger">{h.formError}</Notice> : null}
      {h.draft ? (
        <HealthForm
          questionnaire={h.questionnaire}
          draft={h.draft}
          onChange={h.setDraft}
          errors={h.errors}
          showPregnancy={h.showPregnancy}
        />
      ) : null}
    </OnboardingFrame>
  );
}
