import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, Notice, Screen, Text } from '@/components/ui';
import { downloadMyData } from '@/features/privacy/exportData';

/** "Download my data": one JSON file with everything the server holds about the account. */
export default function MyDataScreen() {
  const { t } = useTranslation(['profile', 'common']);
  const [state, setState] = useState<{ status: 'idle' | 'working' | 'done' } | { status: 'error'; error: unknown }>({
    status: 'idle',
  });

  const download = async () => {
    setState({ status: 'working' });
    try {
      await downloadMyData();
      setState({ status: 'done' });
    } catch (error) {
      setState({ status: 'error', error });
    }
  };

  return (
    <Screen
      footer={
        <Button
          title={state.status === 'working' ? t('myData.downloading') : t('myData.download')}
          loading={state.status === 'working'}
          onPress={() => void download()}
        />
      }
    >
      <Stack.Screen options={{ title: t('myData.title') }} />
      <Text>{t('myData.intro')}</Text>
      <Card>
        <Text variant="caption">{t('myData.includes')}</Text>
        <Text variant="caption" color="textMuted">
          {t('myData.excludes')}
        </Text>
      </Card>
      <Notice tone="warning">{t('myData.careful')}</Notice>
      <Text variant="caption" color="textMuted">
        {t('myData.limit')}
      </Text>
      {state.status === 'done' ? (
        <Notice tone="success">{Platform.OS === 'web' ? t('myData.doneWeb') : t('myData.done')}</Notice>
      ) : null}
      {state.status === 'error' ? <Notice tone="danger">{errorMessage(state.error, t)}</Notice> : null}
    </Screen>
  );
}
