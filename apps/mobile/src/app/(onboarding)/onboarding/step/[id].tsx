import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, ErrorState, Loading, Notice, Screen } from '@/components/ui';
import { skippedSteps } from '@/features/onboarding/api';
import { nextStepAfter, previousStepBefore } from '@/features/onboarding/forms';
import { OnboardingFrame } from '@/features/onboarding/OnboardingFrame';
import { isStepId, type StepId } from '@/features/onboarding/options';
import { StepForm } from '@/features/onboarding/StepForm';
import { useStepEditor } from '@/features/onboarding/useStepEditor';

export default function OnboardingStepScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!isStepId(id)) return <Redirect href="/onboarding" />;
  return <StepScreen key={id} step={id} />;
}

function StepScreen({ step }: { step: StepId }) {
  const { t } = useTranslation(['onboarding', 'common']);
  const router = useRouter();
  const editor = useStepEditor(step);
  const { state, info, draft } = editor;

  if (state.isPending || (state.data && !draft)) return <Loading />;
  if (state.isError || !state.data || !draft) {
    return (
      <Screen edges={['top', 'bottom']}>
        <ErrorState error={state.error} onRetry={() => void state.refetch()} />
      </Screen>
    );
  }

  const steps = state.data.steps;
  const index = steps.findIndex((s) => s.id === step);
  const total = steps.length + 2; // + health screening + summary
  const goNext = () => {
    const next = nextStepAfter(steps, step);
    router.push(next ? `/onboarding/step/${next}` : '/onboarding/health');
  };
  const goBack = () => {
    const prev = previousStepBefore(steps, step);
    if (router.canGoBack()) router.back();
    else if (prev) router.replace(`/onboarding/step/${prev}`);
  };

  return (
    <OnboardingFrame
      position={index + 1}
      total={total}
      title={info?.title ?? t(`onboarding:titles.${step}`)}
      why={info?.why}
      optional={info ? !info.required : false}
      footer={
        <>
          <Button
            title={t('common:actions.continue')}
            loading={editor.saving}
            onPress={async () => {
              if (await editor.submit()) goNext();
            }}
          />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {index > 0 ? (
              <Button style={{ flex: 1 }} title={t('common:actions.back')} variant="secondary" onPress={goBack} />
            ) : null}
            {info && !info.required ? (
              <Button
                style={{ flex: 1 }}
                title={t('common:actions.skip')}
                variant="ghost"
                onPress={async () => {
                  await skippedSteps.add(step);
                  goNext();
                }}
              />
            ) : null}
          </View>
        </>
      }
    >
      {editor.formError ? <Notice tone="danger">{editor.formError}</Notice> : null}
      <StepForm step={step} draft={draft} onChange={editor.setDraft} errors={editor.errors} />
    </OnboardingFrame>
  );
}
