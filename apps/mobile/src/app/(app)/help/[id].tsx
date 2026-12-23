import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { errorMessage } from '@/api/query';
import { Button, Card, ErrorState, Loading, Notice, Pill, Screen, Text, TextField } from '@/components/ui';
import { formatDateTime } from '@/features/profile/hooks';
import { supportErrorKey, useReply, useTicket } from '@/features/support/api';
import { canReply, statusTone } from '@/features/support/format';
import { LIMITS } from '@/features/support/types';
import { validateReply, type TicketErrorKey } from '@/features/support/validation';
import { announce } from '@/lib/announce';

/** One support request: the conversation, its status and a reply box. */
export default function TicketScreen() {
  const { t } = useTranslation('support');
  const { t: tc } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const ticket = useTicket(id);
  const reply = useReply(id);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<TicketErrorKey | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  if (ticket.isPending) return <Loading />;
  if (ticket.isError)
    return (
      <Screen>
        <Stack.Screen options={{ title: t('title') }} />
        <Card>
          <ErrorState error={ticket.error} onRetry={() => void ticket.refetch()} />
        </Card>
      </Screen>
    );
  const tk = ticket.data;
  const open = canReply(tk.status);

  const send = () => {
    const e = validateReply(message);
    setError(e);
    if (e) return;
    reply.mutate(message, {
      onSuccess: () => {
        setMessage('');
        announce(t('thread.sent'));
      },
      onError: (err) => {
        const key = supportErrorKey(err);
        announce(key ? t(key) : errorMessage(err, tc));
      },
    });
  };
  const failure = reply.error
    ? (() => {
        const key = supportErrorKey(reply.error);
        return key ? t(key) : errorMessage(reply.error, tc);
      })()
    : null;

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void ticket.refetch().finally(() => setRefreshing(false));
      }}
    >
      <Stack.Screen options={{ title: t('thread.title', { number: tk.number }) }} />
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text variant="caption" color="textMuted">
            {t(`categories.${tk.category}`)}
          </Text>
          <Text variant="heading">{tk.subject}</Text>
        </View>
        <Pill label={t(`status.${tk.status}`)} tone={statusTone(tk.status)} />
      </View>

      {tk.messages.map((m) => {
        const staff = m.author === 'staff';
        return (
          <Card
            key={m.id}
            tone={staff ? 'primary' : 'default'}
            accessibilityLabel={`${staff ? t('thread.staff') : t('thread.you')}, ${formatDateTime(m.at)}: ${m.body}`}
            style={staff ? styles.staff : styles.mine}
          >
            <Text variant="caption" color={staff ? 'primary' : 'textMuted'}>
              {staff ? t('thread.staff') : t('thread.you')} · {formatDateTime(m.at)}
            </Text>
            <Text selectable>{m.body}</Text>
          </Card>
        );
      })}

      {tk.status === 'resolved' ? <Notice tone="info">{t('thread.resolved')}</Notice> : null}
      {open ? (
        <View style={styles.reply}>
          {failure ? <Notice tone="danger">{failure}</Notice> : null}
          {reply.isSuccess && !message ? <Notice tone="success">{t('thread.sent')}</Notice> : null}
          <TextField
            label={t('thread.reply')}
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={LIMITS.messageMax}
            style={{ minHeight: 100, textAlignVertical: 'top' }}
            error={error ? t(`errors.${error}`) : undefined}
          />
          <Button title={t('thread.send')} loading={reply.isPending} onPress={send} />
        </View>
      ) : (
        <Notice tone="info">{t('thread.closed')}</Notice>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  flex: { flex: 1, gap: 2 },
  staff: { marginRight: 24, gap: 6 },
  mine: { marginLeft: 24, gap: 6 },
  reply: { gap: 12 },
});
