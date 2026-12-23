import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EmptyState, Screen } from '@/components/ui';
import { isLegalDoc } from '@/features/profile/hooks';
import { LegalDocumentView } from '@/features/profile/LegalDocumentView';

export default function LegalScreen() {
  const { t } = useTranslation('auth');
  const { doc } = useLocalSearchParams<{ doc: string }>();
  if (!isLegalDoc(doc)) {
    return (
      <Screen>
        <EmptyState title={t('common:states.empty')} />
      </Screen>
    );
  }
  return (
    <Screen>
      <Stack.Screen options={{ headerTitle: t(`legal.${doc}`) }} />
      <LegalDocumentView doc={doc} />
    </Screen>
  );
}
