import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Card, Text } from '@/components/ui';
import { useAiStatus } from '@/features/ai/status';

/** Today's entry to the coach. Renders nothing unless AI is on. */
export function CoachCard() {
  const { t } = useTranslation('coach');
  const ai = useAiStatus();
  if (!ai.enabled) return null;
  return (
    <Card tone="soft" accessibilityLabel={t('today.title')}>
      <Text variant="heading">{t('today.title')}</Text>
      <Text color="textMuted">{t('today.body')}</Text>
      <Button title={t('today.open')} variant="secondary" onPress={() => router.push('/coach')} />
    </Card>
  );
}
