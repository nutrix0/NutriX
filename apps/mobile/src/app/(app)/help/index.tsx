import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Button, Card, EmptyState, ErrorState, Loading, Pill, Screen, SectionHeader, Text } from '@/components/ui';
import { formatDateTime } from '@/features/profile/hooks';
import { SettingsGroup, SettingsRow } from '@/features/profile/SettingsRow';
import { useTickets } from '@/features/support/api';
import { statusTone } from '@/features/support/format';

/** Help & feedback: write to support, follow your requests, rate NutriX. */
export default function HelpScreen() {
  const { t } = useTranslation('support');
  const tickets = useTickets();
  const [refreshing, setRefreshing] = useState(false);

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void tickets.refetch().finally(() => setRefreshing(false));
      }}
    >
      <Stack.Screen options={{ title: t('title') }} />
      <Text color="textMuted">{t('intro')}</Text>
      <Button title={t('contact.action')} onPress={() => router.push('/help/new')} />

      <SectionHeader title={t('tickets.title')} />
      {tickets.isPending ? (
        <Loading />
      ) : tickets.isError ? (
        <Card>
          <ErrorState error={tickets.error} onRetry={() => void tickets.refetch()} />
        </Card>
      ) : tickets.data.items.length === 0 ? (
        <EmptyState title={t('tickets.none')} />
      ) : (
        <View style={styles.list}>
          {tickets.data.items.map((ticket) => (
            <Card
              key={ticket.id}
              onPress={() => router.push(`/help/${ticket.id}`)}
              accessibilityLabel={`${t('tickets.number', { number: ticket.number })} ${ticket.subject}. ${t(`status.${ticket.status}`)}`}
            >
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text variant="caption" color="textMuted">
                    {t('tickets.number', { number: ticket.number })} · {t(`categories.${ticket.category}`)}
                  </Text>
                  <Text variant="label" numberOfLines={2}>
                    {ticket.subject}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {t('tickets.updated', { date: formatDateTime(ticket.lastMessageAt) })} ·{' '}
                    {ticket.awaitingReply ? t('tickets.waiting') : t('tickets.replied')}
                  </Text>
                </View>
                <Pill label={t(`status.${ticket.status}`)} tone={statusTone(ticket.status)} />
              </View>
            </Card>
          ))}
        </View>
      )}

      <SettingsGroup title={t('feedback.title')}>
        <SettingsRow
          icon="star-outline"
          title={t('feedback.action')}
          onPress={() => router.push({ pathname: '/help/feedback', params: { screen: 'help' } })}
        />
      </SettingsGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  flex: { flex: 1, gap: 2 },
});
