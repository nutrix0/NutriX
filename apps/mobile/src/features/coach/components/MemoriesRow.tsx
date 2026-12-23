import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAiStatus } from '@/features/ai/status';
import { useConsents } from '@/features/profile/hooks';
import { SettingsRow } from '@/features/profile/SettingsRow';

/** Settings entry for coach memories: only when AI is on and the ai_memory consent is granted. */
export function MemoriesRow() {
  const { t } = useTranslation('coach');
  const ai = useAiStatus();
  const consents = useConsents();
  const granted = consents.data?.some((c) => c.purpose === 'ai_memory' && c.granted) ?? false;
  if (!ai.enabled || !granted) return null;
  return <SettingsRow icon="bulb-outline" title={t('settingsRow')} onPress={() => router.push('/settings/memories')} />;
}
