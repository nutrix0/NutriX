import { data } from '@nutrix/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { errorMessage, keys } from '@/api/query';
import { useAuth } from '@/auth/AuthProvider';
import { Button, Card, ErrorState, Loading, Notice, Screen, Text } from '@/components/ui';
import { formatDateTime, useSessions } from '@/features/profile/hooks';

const PLATFORMS = ['android', 'ios', 'web', 'unknown'] as const;

export default function Sessions() {
  const { t } = useTranslation('profile');
  const { signOut } = useAuth();
  const qc = useQueryClient();
  const sessions = useSessions();
  const [confirmAll, setConfirmAll] = useState(false);

  const revoke = useMutation({
    mutationFn: async (sessionId: string) => {
      await api.DELETE('/v1/auth/sessions/{sessionId}', { params: { path: { sessionId } } });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.sessionsList }),
  });
  const revokeAll = useMutation({
    mutationFn: async () => data(await api.POST('/v1/auth/logout-all')),
    // Every session, including this one, is now revoked: clear local state too.
    onSuccess: () => signOut(),
  });
  const failure = revoke.error ?? revokeAll.error;

  return (
    <Screen refreshing={sessions.isRefetching} onRefresh={() => void sessions.refetch()}>
      <Stack.Screen options={{ title: t('sessions.title') }} />
      <Text color="textMuted">{t('sessions.intro')}</Text>
      {failure ? <Notice tone="danger">{errorMessage(failure, t)}</Notice> : null}
      {sessions.isPending ? (
        <Loading />
      ) : sessions.isError ? (
        <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
      ) : (
        sessions.data.map((s) => {
          const platform = (PLATFORMS as readonly string[]).includes(s.device.platform) ? s.device.platform : 'unknown';
          const name = [t(`sessions.platforms.${platform}`), s.device.model].filter(Boolean).join(' · ');
          return (
            <Card key={s.id} tone={s.current ? 'primary' : 'default'}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text variant="label" style={{ flex: 1 }}>
                  {name}
                </Text>
                {s.current ? (
                  <Text variant="caption" color="primary">
                    {t('sessions.thisDevice')}
                  </Text>
                ) : null}
              </View>
              {s.device.appVersion ? (
                <Text variant="caption" color="textMuted">
                  NutriX {s.device.appVersion}
                </Text>
              ) : null}
              <Text variant="caption" color="textMuted">
                {t('sessions.lastUsed', { date: formatDateTime(s.lastUsedAt) })}
              </Text>
              <Text variant="caption" color="textMuted">
                {t('sessions.signedIn', { date: formatDateTime(s.createdAt) })}
              </Text>
              {!s.current ? (
                <Button
                  title={t('sessions.signOutDevice')}
                  variant="secondary"
                  size="sm"
                  loading={revoke.isPending && revoke.variables === s.id}
                  onPress={() => revoke.mutate(s.id)}
                />
              ) : null}
            </Card>
          );
        })
      )}
      {confirmAll ? (
        <View style={{ gap: 8 }}>
          <Notice tone="warning">{t('sessions.confirmAll')}</Notice>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button title={t('common:actions.cancel')} variant="secondary" onPress={() => setConfirmAll(false)} />
            <Button
              title={t('sessions.signOutAll')}
              variant="danger"
              loading={revokeAll.isPending}
              onPress={() => revokeAll.mutate()}
            />
          </View>
        </View>
      ) : (
        <View style={{ gap: 4 }}>
          <Button title={t('sessions.signOutAll')} variant="danger" onPress={() => setConfirmAll(true)} />
          <Text variant="caption" color="textMuted" align="center">
            {t('sessions.signOutAllHint')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
