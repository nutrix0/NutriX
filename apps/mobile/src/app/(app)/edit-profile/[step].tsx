import { Redirect, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Loading, Notice, Screen } from '@/components/ui';
import { isStepId, type StepId } from '@/features/onboarding/options';
import { StepForm } from '@/features/onboarding/StepForm';
import { useStepEditor } from '@/features/onboarding/useStepEditor';

/** Edit one profile section after onboarding. Saving recalculates targets on the server. */
export default function EditProfileStep() {
  const { step } = useLocalSearchParams<{ step: string }>();
  if (!isStepId(step)) return <Redirect href="/" />;
  return <Editor key={step} step={step} />;
}

function Editor({ step }: { step: StepId }) {
  const { t } = useTranslation(['onboarding', 'common']);
  const router = useRouter();
  const editor = useStepEditor(step);
  const title = editor.info?.title ?? t(`onboarding:titles.${step}`);

  return (
    <>
      <Stack.Screen options={{ title }} />
      {editor.state.isPending || (editor.state.data && !editor.draft) ? (
        <Loading />
      ) : editor.state.isError || !editor.draft ? (
        <Screen>
          <ErrorState error={editor.state.error} onRetry={() => void editor.state.refetch()} />
        </Screen>
      ) : (
        <Screen
          footer={
            <Button
              title={t('common:actions.save')}
              loading={editor.saving}
              onPress={async () => {
                if (await editor.submit()) router.back();
              }}
            />
          }
        >
          {editor.info?.why ? <Notice title={t('onboarding:flow.whyWeAsk')}>{editor.info.why}</Notice> : null}
          {editor.formError ? <Notice tone="danger">{editor.formError}</Notice> : null}
          <StepForm step={step} draft={editor.draft} onChange={editor.setDraft} errors={editor.errors} />
          <Notice tone="info">{t('onboarding:edit.recalculates')}</Notice>
        </Screen>
      )}
    </>
  );
}
