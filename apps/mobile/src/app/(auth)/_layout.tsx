import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useHeaderOptions } from '@/theme/navigation';

export default function AuthLayout() {
  const header = useHeaderOptions();
  const { t } = useTranslation('auth');
  return (
    <Stack
      screenOptions={{
        ...header,
        headerTitle: '',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="legal/[doc]" options={{ headerTitle: t('legal.terms') }} />
    </Stack>
  );
}
