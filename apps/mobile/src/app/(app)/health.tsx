import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Button, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { AssessmentView } from '@/features/health/AssessmentView';
import { ConsentCard } from '@/features/health/ConsentCard';
import { HealthForm } from '@/features/health/HealthForm';
import { useHealthEditor } from '@/features/health/useHealthEditor';

/** Review the current screening and update health answers (targets and workouts follow). */
export default function HealthScreen() {
  const { t } = useTranslation(['health', 'common']);
  const router = useRouter();
  const h = useHealthEditor();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  const body = () => {
    if (h.loading) return <Loading />;
    if (h.error || !h.questionnaire || !h.consent) {
      return (
        <Screen>
          <ErrorState error={h.error} onRetry={h.retry} />
        </Screen>
      );
    }
    if (!h.granted) {
      return (
        <Screen>
          <Text color="textMuted">{t('health:why')}</Text>
          <ConsentCard consent={h.consent} />
          <Notice tone="info">{t('health:skipEffect')}</Notice>
        </Screen>
      );
    }
    if (h.profile && !editing) {
      return (
        <Screen footer={<Button title={t('health:update')} variant="secondary" onPress={() => setEditing(true)} />}>
          {saved ? <Notice tone="success">{t('health:saved')}</Notice> : null}
          <Text variant="caption" color="textMuted">
            {t('health:answeredOn', {
              date: new Date(h.profile.answeredAt).toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
            })}
          </Text>
          <AssessmentView assessment={h.profile.assessment} />
          <Text variant="caption" color="textMuted">
            {t('health:privacyNote')}
          </Text>
        </Screen>
      );
    }
    return (
      <Screen
        footer={
          <View style={{ gap: 8 }}>
            <Button
              title={t('common:actions.save')}
              loading={h.saving}
              onPress={async () => {
                if (await h.submit()) {
                  setSaved(true);
                  setEditing(false);
                }
              }}
            />
            {h.profile ? (
              <Button title={t('common:actions.cancel')} variant="ghost" onPress={() => setEditing(false)} />
            ) : (
              <Button title={t('common:actions.back')} variant="ghost" onPress={() => router.back()} />
            )}
          </View>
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
      </Screen>
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: t('health:title') }} />
      {body()}
    </>
  );
}
